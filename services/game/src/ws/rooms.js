/** Au-delà, un joueur déconnecté est considéré comme absent de la partie. */
const ABSENCE_MS = Number(process.env.ABSENCE_MS || 45000);

const rooms = new Map();
// « partie:joueur » → depuis quand il n'a plus de fenêtre ouverte sur la partie.
const missing = new Map();
let presenceListener = () => {};

/** Prévenu quand un joueur entre dans une partie ou la quitte. */
const onPresenceChange = (listener) => { presenceListener = listener; };

function joinRoom(gameId, ws) {
  if (!gameId || !ws) return;

  let sockets = rooms.get(gameId);
  if (!sockets) {
    sockets = new Set();
    rooms.set(gameId, sockets);
  }
  sockets.add(ws);
  presenceListener(String(ws.user.sub), true);
}

function leaveRoom(gameId, ws) {
  if (!gameId || !ws) return;

  const sockets = rooms.get(gameId);
  if (!sockets) return;

  sockets.delete(ws);
  if (sockets.size === 0) {
    rooms.delete(gameId);
  }
  presenceListener(String(ws.user.sub), false);
}

function broadcast(gameId, payload) {
  const message = JSON.stringify(payload);
  for (const ws of rooms.get(gameId) || []) {
    if (ws.readyState === 1) {
      ws.send(message);
    }
  }
}

function eachSocket(gameId, action) {
  for (const ws of rooms.get(gameId) || []) if (ws.readyState === 1) action(ws);
}

/** Comme broadcast, mais avec un contenu propre à chaque joueur. */
function broadcastEach(gameId, buildPayload) {
  for (const ws of rooms.get(gameId) || []) {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify(buildPayload(String(ws.user.sub))));
    }
  }
}

function isConnected(gameId, userId) {
  return [...(rooms.get(gameId) || [])].some(
    (ws) => ws.readyState === 1 && String(ws.user.sub) === String(userId),
  );
}

/** Dans une partie, n'importe laquelle. */
function isPlaying(userId) {
  return [...rooms.keys()].some((gameId) => isConnected(gameId, userId));
}

/** Temps écoulé sans connexion. Le compte part de la première fois où l'on remarque l'absence. */
function missingFor(gameId, userId) {
  const key = `${gameId}:${userId}`;
  if (isConnected(gameId, userId)) {
    missing.delete(key);
    return 0;
  }
  if (!missing.has(key)) missing.set(key, Date.now());
  return Date.now() - missing.get(key);
}

/** Connecté, ou parti depuis trop peu de temps pour qu'on l'oublie (page rechargée, coupure). */
const isHere = (gameId, userId) => isConnected(gameId, userId) || missingFor(gameId, userId) < ABSENCE_MS;

/** Le joueur vient de s'inscrire : il a tout son temps pour ouvrir la partie. */
const expectPlayer = (gameId, userId) => missing.set(`${gameId}:${userId}`, Date.now());

/** Ferme les fenêtres d'un joueur sorti de la partie, après lui avoir dit pourquoi. */
function dismiss(gameId, userId, payload) {
  missing.delete(`${gameId}:${userId}`);
  for (const ws of [...(rooms.get(gameId) || [])]) {
    if (String(ws.user.sub) !== String(userId)) continue;
    if (ws.readyState === 1) ws.send(JSON.stringify(payload));
    leaveRoom(gameId, ws);
    ws.close(1008, 'Tu as quitté cette partie.');
  }
}

function hasPlayers(gameId) {
  return (rooms.get(gameId)?.size || 0) > 0;
}

module.exports = {
  ABSENCE_MS, joinRoom, leaveRoom, broadcast, broadcastEach, eachSocket, dismiss,
  isConnected, isPlaying, isHere, missingFor, expectPlayer, hasPlayers, onPresenceChange,
};
