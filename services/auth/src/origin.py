"""Refuse les requêtes lancées par un autre site (CSRF).

Un navigateur joint l'en-tête Origin à toute requête qui modifie quelque chose.
S'il ne correspond pas à l'adresse du jeu, c'est une autre page qui profite des
cookies du joueur. Complète SameSite, qui laisse passer deux ports de localhost.
"""

import logging
from urllib.parse import urlsplit

from fastapi import FastAPI, Request, Response, status
from fastapi.responses import JSONResponse

logger = logging.getLogger(__name__)

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


def is_allowed_origin(request: Request) -> bool:
    origin = request.headers.get("origin")
    if not origin:
        return True
    # X-Forwarded-Host est écrit par le gateway, un site pirate ne peut pas le choisir.
    expected = request.headers.get("x-forwarded-host") or request.headers.get("host")
    return urlsplit(origin).netloc == expected


def install_origin_check(app: FastAPI) -> None:
    @app.middleware("http")
    async def check_origin(request: Request, call_next) -> Response:  # type: ignore[no-untyped-def]
        if request.method not in SAFE_METHODS and not is_allowed_origin(request):
            logger.warning("Requête refusée : origine %r", request.headers.get("origin"))
            return JSONResponse(
                {"detail": "Origine refusée"}, status_code=status.HTTP_403_FORBIDDEN
            )
        return await call_next(request)
