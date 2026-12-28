"""Lecture de la clé Groq dans Vault, avec l'identité du service ia (policy ia-service)."""

import json
import logging
import time
import urllib.request
from pathlib import Path

logger = logging.getLogger(__name__)


def _call(addr: str, path: str, body: dict | None = None, token: str | None = None) -> dict:
    request = urllib.request.Request(
        f"{addr}/v1/{path}",
        data=None if body is None else json.dumps(body).encode(),
        headers={"X-Vault-Token": token} if token else {},
    )
    with urllib.request.urlopen(request, timeout=5) as response:  # noqa: S310  adresse fixée par le compose
        return json.loads(response.read() or b"{}")


def read_groq_key(addr: str, role_id: str, secret_id_file: str, attempts: int = 5) -> str | None:
    """La clé, ou None. Sans elle, le jeu continue avec ses propres textes : on ne s'arrête pas."""
    for attempt in range(1, attempts + 1):
        try:
            secret_id = Path(secret_id_file).read_text(encoding="utf-8").strip()
            login = _call(addr, "auth/approle/login", {"role_id": role_id, "secret_id": secret_id})
            token = login["auth"]["client_token"]
            try:
                return _call(addr, "secret/data/ia/config", token=token)["data"]["data"].get("groq_api_key") or None
            finally:
                _call(addr, "auth/token/revoke-self", {}, token)
        except Exception as err:  # noqa: BLE001
            logger.warning("Vault : essai %d/%d impossible (%s)", attempt, attempts, type(err).__name__)
            if attempt < attempts:
                time.sleep(2)
    return None
