/** Profil, amis, groupes et invitations. Les messages passent par le canal WebSocket. */
const repo = require('../social/repo');
const service = require('../social/service');
const { getStats, getHistory, getLeaderboard } = require('../db/statsRepo');
const { limits } = require('../security/rateLimit');
const { cleanId, cleanText } = require('../security/validate');
const { decodeAvatar } = require('../security/avatar');
const { saveAvatar, deleteAvatar, readAvatar } = require('../db/avatarsRepo');
const { settleTable } = require('../ws/table');

function registerSocialRoutes(app, { requireAuth, tooMany }) {
  /** Enveloppe commune : identité vérifiée, erreurs prévues traduites, les autres journalisées. */
  const route = (method, path, handler) => app[method](path, requireAuth, async (req, res, next) => {
    try {
      const result = await handler(req, res);
      if (res.headersSent) return undefined;
      if (result?.ok === false) return res.status(result.status).json({ error: result.error });
      return res.json(result);
    } catch (err) {
      return next(err);
    }
  });

  /** Pushes the new profile to the player and their friends. */
  const refreshWithFriends = async (userId) => service.refresh(userId, ...(await repo.listFriendIds(userId)));

  route('get', '/me', async (req) => {
    const before = await repo.getProfile(req.userId);
    await repo.touchProfile(req.userId, req.username);
    // Renamed since the last visit: friends see the new name right away.
    if (before && before.pseudo !== req.username) await refreshWithFriends(req.userId);
    const [profil, stats, historique] = await Promise.all([repo.getProfile(req.userId), getStats(req.userId), getHistory(req.userId)]);
    return { ...profil, stats, historique };
  });
  route('post', '/me/avatar', async (req, res) => {
    const quota = limits.avatar.take(req.userId);
    if (!quota.ok) return tooMany(res, quota.retryAfter, 'Trop de changements d’image. Réessaie dans quelques minutes.');
    const image = decodeAvatar(req.body?.image);
    if (!image) return { ok: false, status: 400, error: 'Cette image ne peut pas servir d’avatar.' };
    // The avatar belongs to a profile, which must exist first.
    await repo.touchProfile(req.userId, req.username);
    await saveAvatar(req.userId, image);
    await refreshWithFriends(req.userId);
    return { ok: true };
  });
  route('post', '/me/avatar/delete', async (req) => {
    await deleteAvatar(req.userId);
    await refreshWithFriends(req.userId);
    return { ok: true };
  });
  route('get', '/avatars/:id', async (req, res) => {
    const id = cleanId(req.params.id);
    const image = id && (await readAvatar(id));
    if (!image) return { ok: false, status: 404, error: 'Aucune image.' };
    return res.set('Cache-Control', 'private, max-age=86400').type('image/jpeg').send(image);
  });

  route('get', '/players', async (req, res) => {
    const quota = limits.search.take(req.userId);
    if (!quota.ok) return tooMany(res, quota.retryAfter, 'Trop de recherches. Attends un peu.');
    const query = cleanText(req.query.q, 30);
    // Deux lettres au moins : la recherche sert à trouver un ami, pas à lister les comptes.
    return { joueurs: query && query.length >= 2 ? await repo.searchPlayers(req.userId, query) : [] };
  });

  route('get', '/profiles/:pseudo', (req) => service.playerProfile(req.userId, req.params.pseudo));
  route('get', '/matches/:id', (req) => service.finishedMatch(req.userId, req.params.id));
  route('get', '/leaderboard', async (req) => ({ joueurs: await getLeaderboard(req.userId, await repo.listFriendIds(req.userId)) }));

  route('get', '/social', (req) => service.socialState(req.userId));
  route('post', '/friends', (req) => service.requestFriend(req.userId, req.body?.userId));
  route('post', '/friends/:id/:action', (req) => service.changeFriend(req.userId, req.params.id, req.params.action));

  route('post', '/notifications/read', (req) => service.readNotifications(req.userId));

  route('post', '/conversations', (req) => service.createGroup(req.userId, req.body || {}));
  route('get', '/conversations/:id/messages', async (req) => {
    const before = Number(req.query.before);
    return { messages: await repo.listMessages(req.userId, req.params.id, Number.isSafeInteger(before) && before > 0 ? before : null) };
  });
  route('post', '/conversations/:id/leave', (req) => service.leaveGroup(req.userId, req.params.id));

  route('post', '/invitations', (req) => service.inviteToGame(req.userId, req.body || {}));
  route('post', '/invitations/:gameId/accept', async (req) => {
    const answer = await service.answerInvitation(req.userId, req.params.gameId, true);
    if (answer.ok) settleTable(answer.gameId);
    return answer;
  });
  route('post', '/invitations/:gameId/decline', (req) => service.answerInvitation(req.userId, req.params.gameId, false));
}

module.exports = { registerSocialRoutes };
