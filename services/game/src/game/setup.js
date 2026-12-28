/** Prépare la table au lancement : monde neuf, personnages attribués, statistiques calculées. */
const { WORLD, RULES, STATS, CLASS_LABELS, get } = require('./content');
const { resetGame, getPlayer, getWorld, persistSession } = require('./sessionStore');

const { points_a_repartir: TOTAL, bonus_max_par_statistique: MAX_PER_STAT } = RULES.joueur;

/** Points ajoutés par le joueur à son personnage. Le site les envoie, mais c'est ici qu'ils sont comptés. */
function validatePoints(raw) {
  if (raw === null || raw === undefined) return { ok: true, value: {} };
  if (typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: 'Répartition illisible.' };
  const value = {};
  let total = 0;
  for (const [stat, points] of Object.entries(raw)) {
    if (!STATS.includes(stat) || !Number.isInteger(points) || points < 0 || points > MAX_PER_STAT) {
      return { ok: false, error: `Chaque statistique reçoit entre 0 et ${MAX_PER_STAT} points.` };
    }
    total += points;
    value[stat] = points;
  }
  return total > TOTAL ? { ok: false, error: `Tu as ${TOTAL} points à répartir, pas plus.` } : { ok: true, value };
}

/** Donne à un joueur son personnage (le sien, sinon le premier libre) et calcule sa fiche. */
function seatPlayer(game, userId) {
  const id = String(userId);
  const seat = game.lobby.players[id];
  // Quatre personnages dans la base : au-delà, on joue un aventurier sans nom.
  const taken = Object.values(game.lobby.players).map((p) => p.personnageId);
  seat.personnageId ||= Object.keys(WORLD.characters).find((c) => !taken.includes(c)) || null;
  const sheet = get('character', seat.personnageId);
  seat.classe = CLASS_LABELS[sheet?.type] || 'Aventurier';

  const player = getPlayer(game.gameId, id);
  player.username = seat.username;
  player.personnageId = seat.personnageId;
  player.vus = [player.playerStats.location];
  for (const stat of STATS) {
    const base = sheet?.base_stats[stat] ?? player.playerStats[stat];
    player.playerStats[stat] = Math.min(sheet?.stat_max || 10, base + (seat.points?.[stat] || 0));
  }
  persistSession(game.gameId, id);
}

function prepareGame(game) {
  const ids = game.playerIds.map(String);
  resetGame(game.gameId, ids.length);
  getWorld(game.gameId).mode = game.mode;
  // Les personnages choisis au salon sont déjà réservés : on complète les autres places.
  for (const id of ids) seatPlayer(game, id);
}

module.exports = { prepareGame, seatPlayer, validatePoints };
