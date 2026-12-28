/** Canal WebSocket d'un joueur : présence, messages, demandes et invitations en direct. */
const repo = require('./repo');
const presence = require('./presence');
const service = require('./service');
const { limits } = require('../security/rateLimit');
const { onPresenceChange } = require('../ws/rooms');

// Changer de page ferme puis rouvre la connexion : on attend avant d'annoncer un départ.
const LEAVE_DELAY_MS = Number(process.env.PRESENCE_MS || 4000);
const announced = new Map();

function announce(userId, delay = 0) {
  setTimeout(() => {
    const statut = presence.statusOf(userId);
    if (announced.get(userId) === statut) return;
    if (statut === 'hors-ligne') {
      announced.delete(userId);
      repo.seen(userId).catch(() => {});
    } else announced.set(userId, statut);
    service.announcePresence(userId).catch((err) => console.error('presence', err.message));
  }, delay).unref();
}

onPresenceChange((userId, arrived) => announce(userId, arrived ? 0 : LEAVE_DELAY_MS));

const reply = (ws, payload) => ws.readyState === 1 && ws.send(JSON.stringify(payload));

async function onSocialMessage(ws, raw) {
  const userId = String(ws.user.sub);
  if (!limits.socket.take(`social:${userId}`).ok) {
    ws.close(1008, 'Too many messages.');
    return;
  }
  let data = null;
  try {
    data = JSON.parse(String(raw));
  } catch { /* traité juste après */ }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return void reply(ws, { type: 'error', text: 'Message illisible.' });

  if (data.type === 'chat_send') {
    const sent = await service.sendMessage(userId, data);
    // « ref » permet au site de rattacher la réponse au message qu'il vient d'envoyer.
    reply(ws, { type: 'chat_sent', ref: typeof data.ref === 'string' ? data.ref.slice(0, 40) : null, ...sent });
  } else if (data.type === 'chat_read' && repo.UUID.test(data.conversationId) && Number.isSafeInteger(data.lastId)) {
    await repo.markRead(userId, data.conversationId, data.lastId);
  } else if (data.type === 'social_sync') {
    reply(ws, await service.socialState(userId));
  }
}

async function openChannel(ws) {
  const userId = String(ws.user.sub);
  presence.add(userId, ws);
  ws.on('message', (raw) => onSocialMessage(ws, raw).catch((err) => {
    console.error('social', err.message);
    reply(ws, { type: 'error', text: 'Le messager s’est perdu en route. Réessaie.' });
  }));
  ws.on('close', () => {
    presence.remove(userId, ws);
    announce(userId, LEAVE_DELAY_MS);
  });
  await repo.touchProfile(userId, ws.user.username || `joueur-${userId}`);
  reply(ws, await service.socialState(userId));
  announce(userId);
}

module.exports = { openChannel };
