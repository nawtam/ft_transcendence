"""Endpoints /auth/* : register, login, session, refresh, logout, me."""

import logging
from datetime import UTC, timedelta

from fastapi import APIRouter, HTTPException, Request, Response, status
from fastapi.responses import JSONResponse
from sqlalchemy import delete, func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from src.config import Settings
from src.db.models import RefreshToken, User
from src.dependencies import (
    ClientAddress,
    CurrentUser,
    DbSession,
    Limits,
    SettingsDep,
    get_current_user,
)
from src.schemas.auth import LoginRequest, RegisterRequest, SessionOut, UsernameRequest, UserOut
from src.security import (
    ACCESS_COOKIE_NAME,
    REFRESH_COOKIE_NAME,
    burn_password_check,
    clear_auth_cookies,
    create_access_token,
    decode_access_token,
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    password_needs_rehash,
    set_access_cookie,
    set_auth_cookies,
    utcnow,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])

USERNAME_TAKEN = "Ce pseudo est déjà utilisé"
INVALID_CREDENTIALS = "Identifiant ou mot de passe incorrect"
# /session renouvelle un jeton d'accès qui expire dans moins de deux minutes.
RENEW_BEFORE_SECONDS = 120

logger = logging.getLogger(__name__)


def _too_many(retry_after: int) -> HTTPException:
    minutes = max(1, round(retry_after / 60))
    return HTTPException(
        status.HTTP_429_TOO_MANY_REQUESTS,
        detail=f"Trop de tentatives. Réessaie dans {minutes} min.",
        headers={"Retry-After": str(retry_after)},
    )


def _open_session(db: Session, user: User, response: Response, settings: Settings) -> None:
    """Crée un refresh token en base et pose les deux cookies.

    Ne commit pas : c'est à l'appelant de le faire.
    """
    raw_refresh, refresh_hash = generate_refresh_token()
    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash=refresh_hash,
            expires_at=utcnow() + timedelta(days=settings.refresh_token_ttl_days),
        )
    )
    access = create_access_token(user_id=user.id, username=user.username)
    set_auth_cookies(response, access, raw_refresh, settings)


def _unauthorized_and_clear(settings: Settings, detail: str) -> Response:
    response = JSONResponse({"detail": detail}, status_code=status.HTTP_401_UNAUTHORIZED)
    clear_auth_cookies(response, settings)
    return response


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    response: Response,
    db: DbSession,
    settings: SettingsDep,
    limits: Limits,
    address: ClientAddress,
) -> UserOut:
    email = payload.email.lower()

    # Compte aussi les échecs : ils permettraient de tester quels pseudos existent.
    if wait := limits.register_address.retry_after(address):
        logger.warning("Inscriptions freinées pour %s", address)
        raise _too_many(wait)
    limits.register_address.hit(address)

    # Unicité du pseudo insensible à la casse ("Nawel" bloque "nawel").
    if db.scalar(select(User.id).where(func.lower(User.username) == payload.username.lower())):
        raise HTTPException(status.HTTP_409_CONFLICT, detail=USERNAME_TAKEN)
    if db.scalar(select(User.id).where(User.email == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, detail="Cet email est déjà utilisé")

    user = User(username=payload.username, email=email, password_hash=hash_password(payload.password))
    db.add(user)
    try:
        db.flush()
    except IntegrityError:
        # Course entre deux inscriptions simultanées : la contrainte UNIQUE tranche.
        db.rollback()
        raise HTTPException(
            status.HTTP_409_CONFLICT, detail="Ce pseudo ou cet email est déjà utilisé"
        ) from None

    # Compte actif immédiatement : on connecte directement l'utilisateur.
    _open_session(db, user, response, settings)
    db.commit()
    return UserOut.model_validate(user)


def _find_user(db: Session, identifier: str) -> User | None:
    """Find a user by email or username, ignoring case. Usernames never contain "@"."""
    identifier = identifier.lower()
    if "@" in identifier:
        return db.scalar(select(User).where(User.email == identifier))
    return db.scalar(select(User).where(func.lower(User.username) == identifier))


@router.post("/login", response_model=UserOut)
def login(
    payload: LoginRequest,
    response: Response,
    db: DbSession,
    settings: SettingsDep,
    limits: Limits,
    address: ClientAddress,
) -> UserOut:
    user = _find_user(db, payload.username)
    # Count attempts per account, so username and email share the same limit.
    target = f"id|{user.id}" if user else f"unknown|{payload.username.lower()}"
    account = f"{address}|{target}"
    # Checked before Argon2, so a blocked attempt stays cheap for the server.
    wait = max(limits.login_account.retry_after(account), limits.login_address.retry_after(address))
    if wait:
        logger.warning("Login throttled: user %s from %s", user.id if user else None, address)
        raise _too_many(wait)

    def refuse() -> HTTPException:
        limits.login_account.hit(account)
        limits.login_address.hit(address)
        # Log the id, not the input: it may be an email address.
        logger.info("Login refused: user %s from %s", user.id if user else None, address)
        return HTTPException(status.HTTP_401_UNAUTHORIZED, detail=INVALID_CREDENTIALS)

    if user is None:
        burn_password_check(payload.password)
        raise refuse()
    if not verify_password(payload.password, user.password_hash):
        raise refuse()
    limits.login_account.reset(account)

    if password_needs_rehash(user.password_hash):
        user.password_hash = hash_password(payload.password)

    # Ménage : refresh tokens expirés. Les révoqués sont gardés jusqu'à leur
    # expiration, car les revoir arriver signale un vol (voir _handle_reuse).
    db.execute(
        delete(RefreshToken).where(
            RefreshToken.user_id == user.id,
            RefreshToken.expires_at <= utcnow(),
        )
        .execution_options(synchronize_session=False)
    )
    _open_session(db, user, response, settings)
    db.commit()
    return UserOut.model_validate(user)


def _handle_reuse(db: Session, raw: str, settings: Settings) -> bool:
    """Un refresh token déjà utilisé revient : soit deux onglets du joueur ont
    renouvelé en même temps, soit le jeton a été copié. Passé un court délai, on
    suppose le vol et on ferme toutes les sessions du compte, car rien ne permet de
    savoir laquelle est la bonne.

    Renvoie True si l'appelant doit garder ses cookies (deux onglets).
    """
    used = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_refresh_token(raw)))
    if used is None or used.revoked_at is None:
        return False

    now = utcnow()
    grace = timedelta(seconds=settings.refresh_reuse_grace_seconds)
    revoked_at = used.revoked_at
    if revoked_at.tzinfo is None:  # SQLite (tests) rend des dates UTC sans fuseau
        revoked_at = revoked_at.replace(tzinfo=UTC)
    if now - revoked_at <= grace:
        return True

    db.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == used.user_id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=now)
        .execution_options(synchronize_session=False)
    )
    db.commit()
    logger.warning("Jeton de session réutilisé : sessions du compte %s fermées", used.user_id)
    return False


def _renew(db: Session, raw: str, response: Response, settings: Settings) -> User | None:
    """Échange un refresh token valide contre une nouvelle session, sinon renvoie None."""
    now = utcnow()
    # FOR UPDATE : si deux refresh arrivent en même temps avec le même token,
    # le second attend le premier, puis ne trouve plus de token valide.
    token = db.scalar(
        select(RefreshToken)
        .where(
            RefreshToken.token_hash == hash_refresh_token(raw),
            RefreshToken.revoked_at.is_(None),
            RefreshToken.expires_at > now,
        )
        .with_for_update()
    )
    user = db.get(User, token.user_id) if token is not None else None
    if token is None or user is None:
        db.rollback()
        return None

    token.revoked_at = now  # rotation : l'ancien token ne resservira plus
    _open_session(db, user, response, settings)
    db.commit()
    return user


@router.post("/session", response_model=SessionOut)
def session(
    request: Request, response: Response, db: DbSession, settings: SettingsDep
) -> SessionOut:
    """Qui est connecté ? Renouvelle la session si besoin, et répond toujours 200.

    Ne pas être connecté n'est pas une erreur : avec /me, chaque visiteur aurait vu des
    erreurs 401 dans la console de son navigateur.
    """
    raw = request.cookies.get(REFRESH_COOKIE_NAME)
    try:
        user = get_current_user(request, db)
        claims = decode_access_token(request.cookies[ACCESS_COOKIE_NAME])
        left = int(claims["exp"] - utcnow().timestamp())
        if left > RENEW_BEFORE_SECONDS or not raw:
            return SessionOut(user=UserOut.model_validate(user), expires_in=max(0, left))
    except HTTPException:
        pass

    if not raw:
        return SessionOut()
    user = _renew(db, raw, response, settings)
    if user is not None:
        return SessionOut(
            user=UserOut.model_validate(user), expires_in=settings.access_token_ttl_minutes * 60
        )
    if _handle_reuse(db, raw, settings):
        return SessionOut(retry=True)
    clear_auth_cookies(response, settings)
    return SessionOut()


@router.post(
    "/refresh",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
    responses={401: {"description": "Refresh token absent, invalide, expiré ou révoqué"}},
)
def refresh(request: Request, db: DbSession, settings: SettingsDep) -> Response:
    raw = request.cookies.get(REFRESH_COOKIE_NAME)
    if not raw:
        return _unauthorized_and_clear(settings, "Refresh token absent")

    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    if _renew(db, raw, response, settings) is None:
        detail = "Refresh token invalide ou expiré"
        if _handle_reuse(db, raw, settings):
            # Les bons cookies viennent d'être posés par l'autre onglet : ne pas les effacer.
            return JSONResponse({"detail": detail}, status_code=status.HTTP_401_UNAUTHORIZED)
        return _unauthorized_and_clear(settings, detail)
    return response


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
def logout(request: Request, db: DbSession, settings: SettingsDep) -> Response:
    raw = request.cookies.get(REFRESH_COOKIE_NAME)
    if raw:
        db.execute(
            update(RefreshToken)
            .where(
                RefreshToken.token_hash == hash_refresh_token(raw),
                RefreshToken.revoked_at.is_(None),
            )
            .values(revoked_at=utcnow())
            .execution_options(synchronize_session=False)
        )
        db.commit()
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    clear_auth_cookies(response, settings)
    return response


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser) -> UserOut:
    return UserOut.model_validate(user)


@router.post("/me/username", response_model=UserOut)
def change_username(
    payload: UsernameRequest,
    response: Response,
    db: DbSession,
    settings: SettingsDep,
    user: CurrentUser,
) -> UserOut:
    """Rename the signed-in user and issue a new access token, which contains the username."""
    taken = select(User.id).where(
        func.lower(User.username) == payload.username.lower(), User.id != user.id
    )
    if db.scalar(taken):
        raise HTTPException(status.HTTP_409_CONFLICT, detail=USERNAME_TAKEN)
    user.username = payload.username
    try:
        db.commit()
    except IntegrityError:
        # Two players asked for the same name at once: the UNIQUE index decides.
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, detail=USERNAME_TAKEN) from None
    access = create_access_token(user_id=user.id, username=user.username)
    set_access_cookie(response, access, settings)
    return UserOut.model_validate(user)
