/**
 * Qui est là ? Les fenêtres ouvertes sur le canal social, et l'état montré aux amis.
 *
 * L'état n'est jamais déclaré par le navigateur : il découle des connexions
 * authentifiées (canal social, partie en cours).
 */
const { isPlaying } = require('../ws/rooms');

const sockets = new Map();
const open = (userId) => [...(sockets.get(userId) || [])].filter((ws) => ws.readyState === 1);

function add(userId, ws) {
  if (!sockets.has(userId)) sockets.set(userId, new Set());
  sockets.get(userId).add(ws);
}

function remove(userId, ws) {
  const set = sockets.get(userId);
  set?.delete(ws);
  if (set?.size === 0) sockets.delete(userId);
}

function sendTo(userId, payload) {
  const text = JSON.stringify(payload);
  for (const ws of open(userId)) ws.send(text);
}

function statusOf(userId) {
  if (isPlaying(userId)) return 'en-partie';
  return open(userId).length ? 'en-ligne' : 'hors-ligne';
}

module.exports = { add, remove, sendTo, statusOf };
