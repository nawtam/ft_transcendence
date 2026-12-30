/**
 * Qui est encore à la table ? Départs, absences et retours.
 *
 * Au lobby, un joueur parti sans prévenir (page fermée, retour à l'accueil) perd
 * sa place au bout de LOBBY_ABSENCE_MS : rester inscrit l'empêcherait de jouer
 * ailleurs. En jeu, il garde sa place, mais son tour passe au bout d'ABSENCE_MS :
 * sans cela, se déconnecter pendant son tour bloquerait toute la table.
 */
const { getGame, leaveGame, ensureTurn, toLobbyState, toTurnState, toPartyState } = require('../game/gameRegistry');
const { autosave, dropAutosave } = require('../game/saves');
const { getWorld } = require('../game/sessionStore');
const { refresh } = require('../social/service');
const { ABSENCE_MS, broadcast, dismiss, hasPlayers, isConnected, missingFor } = require('./rooms');

const LOBBY_ABSENCE_MS = Number(process.env.LOBBY_ABSENCE_MS || 45000);
const timers = new Map();

/** Met à jour la partie en cours affichée sur le reste du site. */
const refreshPlayers = (...userIds) => refresh(...userIds.map(String)).catch((err) => console.error('social', err.message));

/** Un joueur sort de la partie : ses fenêtres se ferment, les autres voient la table à jour. */
function quitTable(gameId, userId, raison = 'quitte') {
  const game = getGame(gameId);
  const unfinished = game?.lobby?.started && game.mode !== 'solo' && !getWorld(gameId).fin;
  const left = leaveGame(gameId, userId);
  if (!left.ok) return left;
  if (left.closed && unfinished) dropAutosave(gameId);
  dismiss(gameId, userId, { type: 'lobby_left', gameId, raison });
  if (!left.closed) showTable(gameId);
  settleTable(gameId);
  refreshPlayers(userId);
  return { ok: true, closed: left.closed };
}

function showTable(gameId) {
  const game = getGame(gameId);
  broadcast(gameId, toLobbyState(game));
  if (!game.lobby?.started) return;
  broadcast(gameId, toTurnState(game));
  broadcast(gameId, toPartyState(game));
}

/** À appeler quand quelqu'un arrive, part, ou que le tour change de main. */
function settleTable(gameId) {
  clearTimeout(timers.get(gameId));
  timers.delete(gameId);
  const game = getGame(gameId);
  if (!game || getWorld(gameId).fin) return;
  const started = Boolean(game.lobby?.started);

  const missing = () => game.playerIds.map(String).filter((id) => !isConnected(gameId, id));
  if (!started) {
    const gone = missing().find((id) => missingFor(gameId, id) >= LOBBY_ABSENCE_MS);
    // quitTable rappelle settleTable : les absents partent un par un.
    if (gone) return void quitTable(gameId, gone, 'absent');
  } else if (hasPlayers(gameId)) {
    // Table vide : on garde la partie en l'état jusqu'au retour de quelqu'un.
    const passed = ensureTurn(gameId);
    broadcast(gameId, toTurnState(game));
    if (passed) autosave(gameId);
  }

  const delay = started ? ABSENCE_MS : LOBBY_ABSENCE_MS;
  const waits = missing().map((id) => delay - missingFor(gameId, id)).filter((ms) => ms > 0);
  if (!waits.length) return;
  const timer = setTimeout(() => settleTable(gameId), Math.min(...waits) + 5);
  timer.unref();
  timers.set(gameId, timer);
}

module.exports = { quitTable, settleTable, refreshPlayers };
