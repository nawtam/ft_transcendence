/** Règles du volet social : qui peut ajouter, écrire ou inviter qui. */
const repo = require('./repo');
const { sendTo, statusOf } = require('./presence');
const { getGame, isMember, isParticipant, joinGame, activeGameOf, playingElsewhere, isBanned, forgive } = require('../game/gameRegistry');
const { cleanText, cleanId } = require('../security/validate');
const { limits } = require('../security/rateLimit');
const { getStats, getHistory, getMatch } = require('../db/statsRepo');
const { get, CLASS_LABELS } = require('../game/content');

const MAX_MESSAGE = 500;
const MAX_GROUP_TITLE = 40;
const MAX_GROUP = 12;
// Emblèmes dessinés dans le site : pas de fichier envoyé, donc rien à filtrer.
const AVATARS = ['epee', 'bouclier', 'couronne', 'dragon', 'flamme', 'lune', 'fleur', 'tour', 'loup', 'grimoire', 'potion', 'corbeau'];

const no = (error, status = 400) => ({ ok: false, status, error });
const slow = (quota) => no(`Doucement ! Réessaie dans ${quota.retryAfter} s.`, 429);

// --- État envoyé au site -----------------------------------------------------------

function liveInvitations(rows, userId) {
  return rows.flatMap((i) => {
    const game = getGame(i.gameId);
    if (!game || isMember(i.gameId, userId)) return [];
    const open = game.lobby?.started ? isParticipant(i.gameId, userId) : game.playerIds.length < game.maxPlayers;
    if (!open) return [];
    return [{ ...i, titre: game.titre, mode: game.mode, places: game.maxPlayers - game.playerIds.length }];
  });
}

/** La partie où ce joueur est inscrit : le site lui propose d'y revenir ou de la quitter. */
function currentGame(userId) {
  const game = activeGameOf(userId);
  return game && { gameId: game.gameId, titre: game.titre, mode: game.mode, universeId: game.universeId, enCours: Boolean(game.lobby?.started) };
}

async function socialState(userId) {
  const [moi, relations, bloques, conversations, invited, notifications] = await Promise.all([
    repo.getProfile(userId), repo.listRelations(userId), repo.listBlocked(userId), repo.listConversations(userId), repo.listInvitations(userId),
    repo.listNotifications(userId),
  ]);
  const invitations = liveInvitations(invited, userId);
  const card = ({ status, requested_by: by, vu, date, ...c }) => c;
  const request = (r) => ({ ...card(r), date: r.date });
  return {
    type: 'social_state',
    moi,
    amis: relations.filter((r) => r.status === 'amis').map((r) => ({ ...card(r), statut: statusOf(r.id), vu: r.vu })),
    recues: relations.filter((r) => r.status === 'demande' && r.requested_by !== userId).map(request),
    envoyees: relations.filter((r) => r.status === 'demande' && r.requested_by === userId).map(request),
    bloques,
    conversations,
    invitations,
    // Une invitation dont la table est pleine ou fermée ne sert plus à rien.
    notifications: notifications.filter((n) => n.type !== 'invitation' || invitations.some((i) => i.gameId === n.ref)),
    partie: currentGame(userId),
  };
}

/** Renvoie son état complet à un joueur connecté, après un changement. */
async function refresh(...userIds) {
  for (const id of new Set(userIds)) {
    if (statusOf(id) !== 'hors-ligne') sendTo(id, await socialState(id));
  }
}

/** Garde une notification, et l'envoie tout de suite si le joueur est là. */
async function notify(userId, type, ref, from, titre) {
  await repo.addNotification(userId, type, ref, from, titre);
  if (statusOf(userId) === 'hors-ligne') return;
  const state = await socialState(userId);
  sendTo(userId, state);
  const notification = state.notifications.find((n) => n.type === type && n.ref === ref);
  if (notification) sendTo(userId, { type: 'notification', notification });
}

async function readNotifications(userId) {
  // Ses autres fenêtres se mettent à jour aussi.
  if (await repo.readNotifications(userId)) await refresh(userId);
  return { ok: true };
}

async function announcePresence(userId) {
  const statut = statusOf(userId);
  for (const friend of await repo.listFriendIds(userId)) sendTo(friend, { type: 'presence', userId, statut });
}

// --- Amis ------------------------------------------------------------------------

async function requestFriend(userId, to) {
  const quota = limits.friendRequest.take(userId);
  if (!quota.ok) return slow(quota);
  const target = cleanId(to);
  if (!target || target === userId) return no('Impossible d’ajouter ce joueur.');
  // Même réponse pour un compte inconnu et pour un joueur qui a bloqué : le blocage reste discret.
  if (!(await repo.getProfile(target)) || (await repo.isBlocked(userId, target))) return no('Impossible d’ajouter ce joueur.', 404);
  const statut = await repo.requestFriend(userId, target);
  if (!statut) return no('Ta demande est déjà envoyée, ou vous êtes déjà amis.', 409);
  if (statut === 'amis') await becomeFriends(userId, target);
  else await notify(target, 'demande_ami', userId, userId);
  await refresh(userId);
  return { ok: true, statut };
}

/** La demande de `other` est acceptée : elle disparaît de la liste, et son auteur est prévenu. */
async function becomeFriends(userId, other) {
  await repo.dropNotification(userId, 'demande_ami', other);
  await notify(other, 'ami_accepte', userId, userId);
}

async function changeFriend(userId, other, action) {
  const target = cleanId(other);
  if (!target || target === userId) return no('Joueur introuvable.', 404);
  let done = true;
  if (action === 'accept') done = !(await repo.isBlocked(userId, target)) && (await repo.acceptFriend(userId, target));
  else if (action === 'remove') {
    done = await repo.removeFriend(userId, target);
    await repo.dropNotification(userId, 'demande_ami', target);
    await repo.dropNotification(target, 'demande_ami', userId);
  }
  else if (action === 'unblock') done = await repo.unblock(userId, target);
  else if (action === 'block') {
    if (!(await repo.getProfile(target))) return no('Joueur introuvable.', 404);
    await repo.block(userId, target);
  } else return no('Action inconnue.', 404);
  if (!done) return no('Cette demande n’existe plus.', 404);
  if (action === 'accept') await becomeFriends(userId, target);
  await refresh(userId, target);
  return { ok: true };
}

/** Fiche d'un joueur. Son palmarès est public ; sa présence et ses parties ne se montrent qu'à ses amis. */
async function playerProfile(userId, username) {
  const name = cleanText(username, 32);
  const profil = name && (await repo.findByName(name));
  if (!profil) return no('Aucun joueur ne porte ce pseudo.', 404);
  const own = profil.id === userId;
  const close = own || (await repo.areFriends(userId, profil.id));
  const [stats, amis, historique] = await Promise.all([getStats(profil.id), repo.listFriendIds(profil.id), close ? getHistory(profil.id) : null]);
  return { ...profil, stats, nombreAmis: amis.length, statut: close && !own ? statusOf(profil.id) : null, historique };
}

/** Détail d'une partie terminée : pour ses joueurs et leurs amis. */
async function finishedMatch(userId, id) {
  const match = /^\d{1,9}$/.test(id) ? await getMatch(Number(id)) : null;
  const ids = match?.joueurs.map((j) => j.id) || [];
  if (!ids.includes(userId) && !(await repo.listFriendIds(userId)).some((f) => ids.includes(f))) return no('Partie introuvable.', 404);
  return { ...match, joueurs: match.joueurs.map((j) => ({ ...j, classe: CLASS_LABELS[get('character', j.personnageId)?.type] || '' })) };
}

// --- Messages ----------------------------------------------------------------------

async function sendMessage(userId, { conversationId, to, text }) {
  if (!limits.message.take(userId).ok) return no('Doucement ! Attends quelques secondes avant d’écrire.', 429);
  const body = cleanText(text, MAX_MESSAGE);
  if (!body) return no(`Un message fait entre 1 et ${MAX_MESSAGE} caractères.`);

  let id = typeof conversationId === 'string' ? conversationId : null;
  let members = id && (await repo.membersFor(userId, id));
  let other = null;
  if (!id) other = cleanId(to);
  else if (!members) return no('Conversation introuvable.', 404);
  else if (members.type === 'prive') other = members.ids.find((m) => m !== userId);

  if (!id || members.type === 'prive') {
    if (!other || other === userId || !(await repo.areFriends(userId, other)) || (await repo.isBlocked(userId, other))) {
      return no('Seuls tes amis peuvent recevoir tes messages.', 403);
    }
    if (!id) {
      id = await repo.openPrivate(userId, other);
      members = { type: 'prive', ids: [userId, other] };
    }
  }
  const message = await repo.addMessage(id, userId, body);
  const deaf = await repo.blockersOf(userId, members.ids);
  for (const member of members.ids) {
    if (deaf.includes(member) || statusOf(member) === 'hors-ligne') continue;
    sendTo(member, { type: 'message', conversation: await repo.getConversation(member, id), message });
  }
  return { ok: true, conversationId: id };
}

async function createGroup(userId, { titre, membres }) {
  const quota = limits.friendRequest.take(userId);
  if (!quota.ok) return slow(quota);
  const title = cleanText(titre, MAX_GROUP_TITLE);
  if (!title) return no(`Le nom du groupe fait entre 1 et ${MAX_GROUP_TITLE} caractères.`);
  const friends = await repo.listFriendIds(userId);
  const ids = [...new Set(Array.isArray(membres) ? membres.map(cleanId) : [])].filter((m) => friends.includes(m));
  if (!ids.length || ids.length >= MAX_GROUP) return no(`Choisis entre 1 et ${MAX_GROUP - 1} amis.`);
  const id = await repo.createGroup(userId, title, ids);
  for (const member of ids) await notify(member, 'groupe', id, userId, title);
  await refresh(userId);
  return { ok: true, conversation: await repo.getConversation(userId, id) };
}

async function leaveGroup(userId, id) {
  const members = await repo.membersFor(userId, id);
  if (!members || !(await repo.leaveGroup(userId, id))) return no('Groupe introuvable.', 404);
  await repo.dropNotification(userId, 'groupe', id);
  await refresh(...members.ids);
  return { ok: true };
}

// --- Invitations ---------------------------------------------------------------------

async function invite(game, from, to) {
  await repo.invite(game.gameId, from, to);
  await notify(to, 'invitation', game.gameId, from, game.titre);
}

async function inviteToGame(userId, { gameId, userId: to }) {
  const quota = limits.invite.take(userId);
  if (!quota.ok) return slow(quota);
  const game = getGame(cleanId(gameId));
  const target = cleanId(to);
  if (!game || !isMember(game.gameId, userId)) return no('Partie introuvable.', 404);
  if (game.mode === 'solo') return no('Une partie solo se joue seul.');
  if (game.lobby?.started && !isParticipant(game.gameId, target)) return no('La partie a déjà commencé.');
  if (!game.lobby?.started && game.playerIds.length >= game.maxPlayers) return no('La partie est complète.');
  if (!target || !(await repo.areFriends(userId, target))) return no('Tu ne peux inviter que tes amis.', 403);
  if (isMember(game.gameId, target)) return no('Ce joueur est déjà dans la partie.');
  // Exclu par l'hôte : lui seul peut le faire revenir.
  if (isBanned(game, target) && String(game.hostUserId) !== userId) return no('L’hôte a exclu ce joueur du lobby.', 403);
  forgive(game, target);
  await invite(game, userId, target);
  return { ok: true, enLigne: statusOf(target) !== 'hors-ligne' };
}

async function cancelInvitation(gameId, userId) {
  await repo.takeInvitation(userId, gameId);
  await repo.dropNotification(userId, 'invitation', gameId);
  await refresh(userId);
}

/** Accepter vaut mot de passe : un membre de la table a ouvert la porte. */
async function answerInvitation(userId, gameId, accept) {
  const game = getGame(cleanId(gameId));
  // Vérifié avant de consommer l'invitation : il pourra l'accepter après avoir quitté l'autre partie.
  const elsewhere = accept && game && playingElsewhere(userId, game.gameId);
  if (elsewhere) return elsewhere;
  const invitation = game && (await repo.takeInvitation(userId, game.gameId));
  if (!invitation) return no('Cette invitation n’existe plus.', 404);
  await repo.dropNotification(userId, 'invitation', game.gameId);
  if (!accept) {
    await refresh(userId);
    return { ok: true };
  }
  if (!invitation.fraiche) {
    await refresh(userId);
    return no('Cette invitation a expiré.', 410);
  }
  const joined = await joinGame(game.gameId, userId, null, { invited: true });
  await refresh(userId);
  if (!joined.ok) return no(joined.error === 'Game is full.' ? 'La partie est complète.' : joined.error, 409);
  return { ok: true, gameId: game.gameId, universeId: game.universeId, enCours: Boolean(game.lobby?.started) };
}

/** Une sauvegarde est reprise : ceux qui y jouaient sont invités à revenir, amis ou non. */
async function announceResume(game, userId) {
  for (const { id } of game.reprise?.places || []) {
    if (id === userId || (await repo.isBlocked(userId, id))) continue;
    await invite(game, userId, id);
  }
}

module.exports = { AVATARS, playerProfile, finishedMatch, socialState, refresh, announcePresence, requestFriend, changeFriend, sendMessage, createGroup, leaveGroup, inviteToGame, answerInvitation, announceResume, cancelInvitation, readNotifications };
