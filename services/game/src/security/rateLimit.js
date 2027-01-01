/**
 * Limiteur de fréquence en mémoire.
 *
 * Compte les passages par clé (joueur, partie...) sur une fenêtre glissante.
 * Suffisant tant que le service tourne en un seul exemplaire, comme dans le
 * docker-compose ; avec plusieurs exemplaires il faudrait un compteur partagé.
 */
function createLimiter({ max, windowMs }) {
  const hits = new Map();

  function recent(key, now) {
    const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (list.length) hits.set(key, list);
    else hits.delete(key);
    return list;
  }

  const sweep = setInterval(() => {
    const now = Date.now();
    for (const key of [...hits.keys()]) recent(key, now);
  }, windowMs);
  sweep.unref();

  return {
    /** Enregistre un passage. { ok: false, retryAfter } si la limite est atteinte. */
    take(key) {
      const now = Date.now();
      const list = recent(key, now);
      if (list.length >= max) {
        return { ok: false, retryAfter: Math.ceil((windowMs - (now - list[0])) / 1000) };
      }
      hits.set(key, [...list, now]);
      return { ok: true };
    },
    /** Regarde sans enregistrer. */
    peek(key) {
      const now = Date.now();
      const list = recent(key, now);
      return list.length < max
        ? { ok: true }
        : { ok: false, retryAfter: Math.ceil((windowMs - (now - list[0])) / 1000) };
    },
    reset(key) {
      hits.delete(key);
    },
  };
}

const MINUTE = 60 * 1000;

const limits = {
  // Création de parties, par joueur.
  createGame: createLimiter({ max: 30, windowMs: 10 * MINUTE }),
  // Mots de passe ratés, par joueur et par partie.
  joinFailure: createLimiter({ max: 5, windowMs: 10 * MINUTE }),
  // Actions envoyées à l'IA, par joueur (chaque action = un appel payant).
  action: createLimiter({ max: 20, windowMs: MINUTE }),
  // Messages de salon, par joueur.
  chat: createLimiter({ max: 10, windowMs: 10 * 1000 }),
  // Sauvegardes manuelles et chargements, par joueur.
  save: createLimiter({ max: 6, windowMs: MINUTE }),
  // Avatar uploads, per player.
  avatar: createLimiter({ max: 10, windowMs: 10 * MINUTE }),
  // Messages privés et de groupe, par joueur.
  message: createLimiter({ max: 15, windowMs: 10 * 1000 }),
  // Demandes d'ami, recherches, invitations : freine le harcèlement et l'énumération des comptes.
  friendRequest: createLimiter({ max: 20, windowMs: 10 * MINUTE }),
  search: createLimiter({ max: 30, windowMs: MINUTE }),
  invite: createLimiter({ max: 20, windowMs: 5 * MINUTE }),
  // Tous messages WebSocket confondus, par joueur.
  socket: createLimiter({ max: 60, windowMs: 10 * 1000 }),
};

module.exports = { createLimiter, limits };
