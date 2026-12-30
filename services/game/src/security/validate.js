/**
 * Contrôle de tout ce qui vient d'un joueur ou de l'IA avant de l'enregistrer.
 *
 * Le WAF ne lit pas les messages WebSocket : ces vérifications sont donc la
 * seule barrière pour le salon et les actions de jeu.
 */
const MAX_TITLE = 60;
const MAX_CHAT = 300;
const MAX_ACTION = 500;
const MAX_NARRATION = 4000;

const GAME_MODES = ['solo', 'cooperatif', 'chacunPourSoi', 'equipeVsEquipe'];
const ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;

/** Texte propre (sans caractères de contrôle, une seule ligne), ou null. */
function cleanText(value, max) {
  if (typeof value !== 'string') return null;
  const text = value
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]+/g, ' ')
    .trim();
  return text && text.length <= max ? text : null;
}

function cleanId(value) {
  return typeof value === 'string' && ID_PATTERN.test(value) ? value : null;
}

function validateNewGame(body) {
  const input = body && typeof body === 'object' ? body : {};
  const mode = input.mode ?? 'solo';
  if (!GAME_MODES.includes(mode)) return { ok: false, error: 'Mode de jeu inconnu.' };

  let maxPlayers = 1;
  if (mode !== 'solo') {
    maxPlayers = Number(input.maxPlayers ?? 4);
    if (!Number.isInteger(maxPlayers) || maxPlayers < 2 || maxPlayers > 8) {
      return { ok: false, error: 'Le nombre de joueurs doit être compris entre 2 et 8.' };
    }
  }

  let titre = null;
  if (input.titre !== undefined && input.titre !== null && input.titre !== '') {
    titre = cleanText(input.titre, MAX_TITLE);
    if (!titre) return { ok: false, error: `Le titre doit faire entre 1 et ${MAX_TITLE} caractères.` };
  }

  let universeId = null;
  if (input.universeId !== undefined && input.universeId !== null) {
    universeId = cleanId(input.universeId);
    if (!universeId) return { ok: false, error: 'Univers inconnu.' };
  }

  const visibilite = input.visibilite === 'prive' ? 'prive' : 'public';
  let password = null;
  if (visibilite === 'prive') {
    // Facultatif : sans lui, on n'entre que sur invitation.
    password = typeof input.password === 'string' ? input.password.trim() : '';
    if (password && (password.length < 4 || password.length > 128)) {
      return { ok: false, error: 'Le mot de passe de la partie doit faire entre 4 et 128 caractères.' };
    }
  }

  return { ok: true, value: { mode, maxPlayers, titre, universeId, visibilite, password: password || null } };
}

/** Forme de l'identifiant seulement : son existence est vérifiée dans la base de contenu. */
function validatePick(personnageId) {
  if (personnageId === null || personnageId === undefined) return { ok: true, value: null };
  const id = cleanId(personnageId);
  return id ? { ok: true, value: id } : { ok: false, error: 'Personnage inconnu.' };
}

module.exports = {
  MAX_CHAT,
  MAX_ACTION,
  MAX_NARRATION,
  cleanText,
  cleanId,
  validateNewGame,
  validatePick,
};
