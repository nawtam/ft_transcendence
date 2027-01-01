"""Tests des protections : essais répétés, vol de session, origine, mots de passe."""

from datetime import timedelta, timezone
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import update

from src.config import get_settings
from src.db.models import RefreshToken
from src.password_policy import password_problem
from src.rate_limit import RateLimiter
from src.routers.auth import _handle_reuse
from src.security import ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME, utcnow

USER = {"username": "Nawel", "email": "nawel@exemple.fr", "password": "un-secret-solide"}


def login(client: TestClient, password: str, username: str = "Nawel", **headers: str):
    return client.post(
        "/auth/login", json={"username": username, "password": password}, headers=headers
    )


# --- Essais répétés ---------------------------------------------------------


def test_login_is_slowed_down_then_blocked(client: TestClient) -> None:
    client.post("/auth/register", json=USER)
    codes = [login(client, f"essai-{i}").status_code for i in range(10)]
    assert codes == [401] * 8 + [429] * 2

    blocked = login(client, USER["password"])
    assert blocked.status_code == 429  # même le bon mot de passe attend
    assert int(blocked.headers["retry-after"]) > 0


def test_login_limit_does_not_lock_out_other_addresses(client: TestClient) -> None:
    client.post("/auth/register", json=USER)
    for i in range(10):
        login(client, f"essai-{i}", **{"X-Real-IP": "203.0.113.7"})
    # Le vrai joueur, ailleurs, n'est pas gêné par l'attaque sur son compte.
    assert login(client, USER["password"], **{"X-Real-IP": "198.51.100.4"}).status_code == 200


def test_username_case_does_not_bypass_the_limit(client: TestClient) -> None:
    for i in range(8):
        login(client, "x", username="Nawel" if i % 2 else "nAWEL")
    assert login(client, "x", username="NAWEL").status_code == 429


def test_username_and_email_share_the_same_limit(client: TestClient) -> None:
    client.post("/auth/register", json=USER)
    for i in range(8):
        login(client, "x", username=USER["email"] if i % 2 else USER["username"])
    assert login(client, USER["password"]).status_code == 429
    assert login(client, USER["password"], username=USER["email"]).status_code == 429


def test_successful_login_resets_the_counter(client: TestClient) -> None:
    client.post("/auth/register", json=USER)
    for _ in range(3):
        for i in range(5):
            assert login(client, f"essai-{i}").status_code == 401
        assert login(client, USER["password"]).status_code == 200


def test_register_is_limited_per_address(client: TestClient) -> None:
    codes = [
        client.post(
            "/auth/register",
            json={**USER, "username": f"joueur{i}", "email": f"j{i}@exemple.fr"},
        ).status_code
        for i in range(31)
    ]
    assert codes == [201] * 30 + [429]


def test_limiter_window_slides() -> None:
    now = [0.0]
    limiter = RateLimiter(2, 60, clock=lambda: now[0])
    limiter.hit("a")
    now[0] = 30
    limiter.hit("a")
    assert limiter.retry_after("a") > 0
    assert limiter.retry_after("b") == 0
    now[0] = 61  # le premier essai est oublié
    assert limiter.retry_after("a") == 0


# --- Vol de session ----------------------------------------------------------


def age_revocations(db, seconds: int) -> None:
    with db.session() as s:
        s.execute(
            update(RefreshToken)
            .where(RefreshToken.revoked_at.is_not(None))
            .values(revoked_at=utcnow() - timedelta(seconds=seconds))
        )
        s.commit()


def refresh_with(client: TestClient, token: str):
    client.cookies.clear()
    client.cookies.set(REFRESH_COOKIE_NAME, token)
    return client.post("/auth/refresh")


def test_reused_refresh_token_closes_every_session(client: TestClient, db) -> None:
    client.post("/auth/register", json=USER)
    stolen = client.cookies[REFRESH_COOKIE_NAME]

    thief = refresh_with(client, stolen)
    thief_token = thief.cookies[REFRESH_COOKIE_NAME]
    age_revocations(db, 60)

    assert refresh_with(client, stolen).status_code == 401  # la victime revient
    assert refresh_with(client, thief_token).status_code == 401  # le voleur est coupé


def test_two_tabs_refreshing_together_stay_logged_in(client: TestClient) -> None:
    client.post("/auth/register", json=USER)
    shared = client.cookies[REFRESH_COOKIE_NAME]
    first = refresh_with(client, shared)
    second = refresh_with(client, shared)
    assert second.status_code == 401
    assert "set-cookie" not in second.headers  # n'efface pas les cookies du premier
    assert refresh_with(client, first.cookies[REFRESH_COOKIE_NAME]).status_code == 204


def test_reuse_is_detected_when_postgres_is_not_in_utc() -> None:
    """Postgres rend les dates dans le fuseau de la session, pas forcément en UTC."""
    paris = timezone(timedelta(hours=1))
    used = SimpleNamespace(user_id=1, revoked_at=utcnow().astimezone(paris) - timedelta(minutes=5))
    executed = []
    db = SimpleNamespace(scalar=lambda _: used, execute=executed.append, commit=lambda: None)
    assert _handle_reuse(db, "jeton", get_settings()) is False
    assert executed  # les sessions ont bien été fermées


# --- Origine et cookies --------------------------------------------------------


def test_other_sites_cannot_post(client: TestClient) -> None:
    evil = client.post("/auth/logout", headers={"Origin": "https://pirate.example"})
    assert evil.status_code == 403
    null_origin = client.post("/auth/logout", headers={"Origin": "null"})
    assert null_origin.status_code == 403
    # Même machine, autre port : toujours un autre site.
    other_port = client.post("/auth/logout", headers={"Origin": "http://testserver:9999"})
    assert other_port.status_code == 403
    assert client.post("/auth/logout", headers={"Origin": "http://testserver"}).status_code == 204


def test_origin_uses_the_public_host_set_by_the_gateway(client: TestClient) -> None:
    headers = {"Origin": "https://localhost:2026", "X-Forwarded-Host": "localhost:2026"}
    assert client.post("/auth/logout", headers=headers).status_code == 204


def test_cookies_are_strict_and_http_only(client: TestClient) -> None:
    r = client.post("/auth/register", json=USER)
    cookies = r.headers.get_list("set-cookie")
    assert {c.split("=")[0] for c in cookies} == {ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME}
    assert all("HttpOnly" in c and "samesite=strict" in c.lower() for c in cookies)


# --- Mots de passe -------------------------------------------------------------


@pytest.mark.parametrize(
    "password",
    ["court", "a" * 129, "motdepasse", "Password123", "azertyuiop", "aaaaaaaaaa", "nawel-2026"],
)
def test_weak_passwords_are_refused(client: TestClient, password: str) -> None:
    r = client.post("/auth/register", json={**USER, "password": password})
    assert r.status_code == 422
    assert "mot de passe" in r.json()["detail"][0]["msg"].lower()
    assert password not in r.text  # la réponse ne recopie pas la saisie


def test_long_simple_passphrases_are_accepted() -> None:
    assert password_problem("trois chevaux sous la pluie", "Nawel", "n@exemple.fr") is None


# --- Messages d'erreur -----------------------------------------------------------


def test_readiness_does_not_leak_database_details(client: TestClient) -> None:
    class BrokenDb:
        def ping(self) -> None:
            raise RuntimeError("connection to 172.18.0.4 failed for user v-root-x")

    client.app.state.db = BrokenDb()
    r = client.get("/health/ready")
    assert r.status_code == 503
    assert "172.18" not in r.text
