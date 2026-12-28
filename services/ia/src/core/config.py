import os
from pathlib import Path
from dotenv import find_dotenv, load_dotenv

from src.core.vault import read_groq_key

_current_file = Path(__file__).resolve()

_IA_SERVICE_ROOT = _current_file.parents[2]

try:
    _MONOREPO_ROOT = _current_file.parents[4]
except IndexError:
    _MONOREPO_ROOT = _IA_SERVICE_ROOT

def _load_env() -> None:
    for candidate in (_MONOREPO_ROOT / ".env", _IA_SERVICE_ROOT / ".env"):
        if candidate.is_file():
            load_dotenv(candidate, override=False)
            return

    path = find_dotenv()
    if path:
        load_dotenv(path, override=False)

_load_env()

DATABASE_URL = os.getenv("DATABASE_URL") or os.getenv("AI_DATABASE_URL")
# Dans Docker, la clé est lue dans Vault. Hors Docker, elle vient du .env.
if os.getenv("VAULT_ROLE_ID"):
    GROQ_API_KEY = read_groq_key(
        os.getenv("VAULT_ADDR", "http://vault:8200"),
        os.environ["VAULT_ROLE_ID"],
        os.getenv("VAULT_SECRET_ID_FILE", "/run/vault/secret_id"),
    )
else:
    GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_MODEL = os.getenv("GROQ_MODEL") or "openai/gpt-oss-120b"

# Les modèles gpt-oss réfléchissent avant de répondre, et cette réflexion compte dans
# la limite de longueur : on la garde courte. Les autres modèles refusent ce réglage.
MODEL_OPTIONS = {"reasoning_effort": "low"} if GROQ_MODEL.startswith("openai/gpt-oss") else {}

# Une réponse du jeu tient en quelques phrases. Ce plafond évite qu'un message
# piégé ne fasse écrire (et payer) des pages de texte.
MAX_OUTPUT_TOKENS = int(os.getenv("IA_MAX_OUTPUT_TOKENS", "2048"))
