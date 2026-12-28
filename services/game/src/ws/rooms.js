const rooms = new Map();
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

function hasPlayers(gameId) {
  return (rooms.get(gameId)?.size || 0) > 0;
}

module.exports = { joinRoom, leaveRoom, broadcast, broadcastEach, eachSocket, isConnected, isPlaying, hasPlayers, onPresenceChange };
