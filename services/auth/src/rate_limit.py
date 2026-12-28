"""Frein aux essais répétés (connexion, inscription).

Compteurs en mémoire, sur une fenêtre glissante. Le service tourne en un seul
processus (voir containerfile) ; avec plusieurs, il faudrait un compteur partagé.
"""

import threading
import time
from collections import deque
from collections.abc import Callable

Clock = Callable[[], float]


class RateLimiter:
    def __init__(self, limit: int, window_seconds: int, clock: Clock = time.monotonic) -> None:
        self._limit = limit
        self._window = window_seconds
        self._clock = clock
        self._lock = threading.Lock()
        self._hits: dict[str, deque[float]] = {}
        self._next_sweep = 0.0

    def _recent(self, key: str, now: float) -> deque[float]:
        hits = self._hits.get(key, deque())
        while hits and now - hits[0] >= self._window:
            hits.popleft()
        return hits

    def _sweep(self, now: float) -> None:
        """Oublie les clés inactives, pour que la mémoire ne grossisse pas."""
        if now < self._next_sweep:
            return
        self._next_sweep = now + self._window
        for key in list(self._hits):
            if not self._recent(key, now):
                del self._hits[key]

    def retry_after(self, key: str) -> int:
        """0 si la clé peut encore essayer, sinon le nombre de secondes à attendre."""
        with self._lock:
            now = self._clock()
            hits = self._recent(key, now)
            if len(hits) < self._limit:
                return 0
            return max(1, int(self._window - (now - hits[0])) + 1)

    def hit(self, key: str) -> None:
        with self._lock:
            now = self._clock()
            self._sweep(now)
            hits = self._recent(key, now)
            hits.append(now)
            self._hits[key] = hits

    def reset(self, key: str) -> None:
        with self._lock:
            self._hits.pop(key, None)


class AuthLimits:
    """Les limites du service. Une instance par application (voir create_app)."""

    def __init__(self, clock: Clock = time.monotonic) -> None:
        quarter = 15 * 60
        # Un même compte visé depuis une même adresse.
        self.login_account = RateLimiter(8, quarter, clock)
        # Un mot de passe courant essayé sur beaucoup de comptes. Volontairement
        # large : derrière Docker ou un partage de connexion, plusieurs joueurs
        # arrivent avec la même adresse.
        self.login_address = RateLimiter(60, quarter, clock)
        self.register_address = RateLimiter(30, 60 * 60, clock)
