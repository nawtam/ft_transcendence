/**
 * Passe le tour d'un joueur parti.
 *
 * Sans cela, il suffisait de se déconnecter pendant son tour pour bloquer la
 * partie de toute la table. Le joueur a ABSENCE_MS pour revenir ; ensuite son
 * tour passe au suivant, et il retrouvera sa place à son retour.
 */
const { getGame, toTurnState } = require('../game/gameRegistry');
const { nextTurn } = require('../game/saves');
const { getWorld } = require('../game/sessionStore');
const { broadcast, isConnected, hasPlayers } = require('./rooms');

const ABSENCE_MS = Number(process.env.ABSENCE_MS || 45000);
const timers = new Map();

function currentPlayer(gameId) {
  const game = getGame(gameId);
  return game?.lobby?.started && !getWorld(gameId).fin ? toTurnState(game).currentTurnUserId : null;
}

/** À appeler quand un joueur part ou quand le tour change de main. */
function watchAbsence(gameId) {
  const userId = currentPlayer(gameId);
  if (!userId || isConnected(gameId, userId) || timers.has(gameId)) return;

  const timer = setTimeout(() => {
    timers.delete(gameId);
    // Table vide : on garde la partie en l'état jusqu'au retour de quelqu'un.
    if (!hasPlayers(gameId)) return;
    const current = currentPlayer(gameId);
    if (current && current === userId && !isConnected(gameId, current)) {
      const advanced = nextTurn(gameId);
      if (advanced.ok) broadcast(gameId, advanced.state);
    }
    watchAbsence(gameId);
  }, ABSENCE_MS);
  timer.unref();
  timers.set(gameId, timer);
}

module.exports = { watchAbsence };
