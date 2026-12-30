/**
 * Profils, amis, conversations, invitations.
 *
 * Règle commune : toute lecture part de l'identifiant du jeton. Une conversation
 * n'est lue ou écrite qu'en passant par conversation_members.
 */
const { pool } = require('../db/gamesRepo');

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const PAGE = 40;

const one = async (sql, args) => (await pool.query(sql, args)).rows[0] || null;
const all = async (sql, args) => (await pool.query(sql, args)).rows;
const did = async (sql, args) => (await pool.query(sql, args)).rowCount > 0;

/** Paire dans un ordre fixe : une seule ligne par couple, quel que soit le demandeur. */
const pair = (a, b) => (a < b ? [a, b] : [b, a]);

const LEVEL = '1 + coalesce(s.total_xp, 0) / 500 AS niveau';
const CARD = `p.user_id AS id, p.username AS pseudo, p.avatar, ${LEVEL}`;

// --- Profils -------------------------------------------------------------------

async function touchProfile(userId, username) {
  await pool.query(
    `INSERT INTO profiles (user_id, username) VALUES ($1, $2)
     ON CONFLICT (user_id) DO UPDATE SET username = EXCLUDED.username, last_seen = now()`,
    [userId, username],
  );
}

const seen = (userId) => pool.query('UPDATE profiles SET last_seen = now() WHERE user_id = $1', [userId]);
const getProfile = (userId) => one(`SELECT ${CARD} FROM profiles p LEFT JOIN player_stat s USING (user_id) WHERE p.user_id = $1`, [userId]);
const setAvatar = (userId, avatar) => did('UPDATE profiles SET avatar = $2 WHERE user_id = $1', [userId, avatar]);

/** Le compte qui porte ce pseudo aujourd'hui, sans tenir compte des majuscules. */
const findByName = (username) => one(
  `SELECT ${CARD} FROM profiles p LEFT JOIN player_stat s USING (user_id)
   WHERE lower(p.username) = lower($1) ORDER BY p.username = $1 DESC, p.last_seen DESC LIMIT 1`,
  [username],
);

/** Recherche par début de pseudo. Ceux qui ont bloqué le demandeur n'apparaissent pas. */
const searchPlayers = (userId, prefix) => all(
  `SELECT ${CARD} FROM profiles p LEFT JOIN player_stat s USING (user_id)
   WHERE lower(p.username) LIKE $2 AND p.user_id <> $1
     AND NOT EXISTS (SELECT 1 FROM blocks b WHERE b.user_id = p.user_id AND b.blocked_id = $1)
   ORDER BY length(p.username), p.username LIMIT 8`,
  [userId, `${prefix.toLowerCase().replace(/[\\%_]/g, '\\$&')}%`],
);

// --- Amis ----------------------------------------------------------------------

const listRelations = (userId) => all(
  `SELECT ${CARD}, f.status, f.requested_by, f.created_at AS date, p.last_seen AS vu
   FROM friendships f
   JOIN profiles p ON p.user_id = CASE WHEN f.user_a = $1 THEN f.user_b ELSE f.user_a END
   LEFT JOIN player_stat s ON s.user_id = p.user_id
   WHERE f.user_a = $1 OR f.user_b = $1 ORDER BY lower(p.username)`,
  [userId],
);
const listFriendIds = async (userId) => (await all(
  `SELECT CASE WHEN user_a = $1 THEN user_b ELSE user_a END AS id FROM friendships
   WHERE status = 'amis' AND (user_a = $1 OR user_b = $1)`,
  [userId],
)).map((r) => r.id);

const areFriends = async (a, b) => Boolean(await one("SELECT 1 FROM friendships WHERE user_a = $1 AND user_b = $2 AND status = 'amis'", pair(a, b)));
const isBlocked = async (a, b) => Boolean(await one('SELECT 1 FROM blocks WHERE (user_id = $1 AND blocked_id = $2) OR (user_id = $2 AND blocked_id = $1)', [a, b]));
const listBlocked = (userId) => all(`SELECT ${CARD} FROM blocks b JOIN profiles p ON p.user_id = b.blocked_id LEFT JOIN player_stat s ON s.user_id = p.user_id WHERE b.user_id = $1 ORDER BY lower(p.username)`, [userId]);

/** 'demande', ou 'amis' si l'autre avait déjà demandé. null : la demande était déjà là. */
async function requestFriend(from, to) {
  const row = await one(
    `INSERT INTO friendships (user_a, user_b, requested_by, status) VALUES ($1, $2, $3, 'demande')
     ON CONFLICT (user_a, user_b) DO UPDATE
       SET status = 'amis' WHERE friendships.status = 'demande' AND friendships.requested_by <> $3
     RETURNING status`,
    [...pair(from, to), from],
  );
  return row?.status ?? null;
}

/** Seul celui qui a reçu la demande peut l'accepter. */
const acceptFriend = (userId, from) => did(
  "UPDATE friendships SET status = 'amis' WHERE user_a = $1 AND user_b = $2 AND status = 'demande' AND requested_by = $3",
  [...pair(userId, from), from],
);
const removeFriend = (a, b) => did('DELETE FROM friendships WHERE user_a = $1 AND user_b = $2', pair(a, b));

async function block(userId, other) {
  await pool.query('INSERT INTO blocks (user_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [userId, other]);
  await removeFriend(userId, other);
  await pool.query('DELETE FROM game_invitations WHERE (from_user = $1 AND to_user = $2) OR (from_user = $2 AND to_user = $1)', [userId, other]);
  await pool.query('DELETE FROM notifications WHERE (from_user = $1 AND user_id = $2) OR (from_user = $2 AND user_id = $1)', [userId, other]);
}
const unblock = (userId, other) => did('DELETE FROM blocks WHERE user_id = $1 AND blocked_id = $2', [userId, other]);

// --- Conversations ---------------------------------------------------------------

async function openPrivate(a, b) {
  const key = pair(a, b).join(':');
  const row = await one(
    `INSERT INTO conversations (kind, pair_key, created_by) VALUES ('prive', $1, $2)
     ON CONFLICT (pair_key) DO UPDATE SET pair_key = EXCLUDED.pair_key RETURNING id`,
    [key, a],
  );
  await pool.query('INSERT INTO conversation_members (conversation_id, user_id) VALUES ($1, $2), ($1, $3) ON CONFLICT DO NOTHING', [row.id, a, b]);
  return row.id;
}

async function createGroup(owner, title, members) {
  const row = await one("INSERT INTO conversations (kind, title, created_by) VALUES ('groupe', $1, $2) RETURNING id", [title, owner]);
  await pool.query('INSERT INTO conversation_members (conversation_id, user_id) SELECT $1, unnest($2::text[]) ON CONFLICT DO NOTHING', [row.id, [owner, ...members]]);
  return row.id;
}

const VIEW = `
  SELECT c.id, c.kind AS type, c.title AS titre, c.last_message_at AS date,
    (SELECT json_agg(json_build_object('id', p.user_id, 'pseudo', p.username, 'avatar', p.avatar) ORDER BY p.username)
     FROM conversation_members o JOIN profiles p ON p.user_id = o.user_id WHERE o.conversation_id = c.id) AS membres,
    (SELECT count(*)::int FROM messages x WHERE x.conversation_id = c.id AND x.id > m.last_read_id AND x.author_id <> $1
       AND NOT EXISTS (SELECT 1 FROM blocks b WHERE b.user_id = $1 AND b.blocked_id = x.author_id)) AS "nonLus",
    (SELECT json_build_object('auteurId', x.author_id, 'texte', left(x.body, 80)) FROM messages x WHERE x.conversation_id = c.id
       AND NOT EXISTS (SELECT 1 FROM blocks b WHERE b.user_id = $1 AND b.blocked_id = x.author_id) ORDER BY x.id DESC LIMIT 1) AS dernier
  FROM conversations c JOIN conversation_members m ON m.conversation_id = c.id AND m.user_id = $1`;

const listConversations = (userId) => all(`${VIEW} ORDER BY c.last_message_at DESC LIMIT 100`, [userId]);
const getConversation = (userId, id) => (UUID.test(id) ? one(`${VIEW} WHERE c.id = $2`, [userId, id]) : null);

/** Membres de la conversation, ou null si le demandeur n'en fait pas partie. */
async function membersFor(userId, id) {
  if (!UUID.test(id)) return null;
  const rows = await all('SELECT m.user_id, c.kind FROM conversation_members m JOIN conversations c ON c.id = m.conversation_id WHERE m.conversation_id = $1', [id]);
  return rows.some((r) => r.user_id === userId) ? { type: rows[0].kind, ids: rows.map((r) => r.user_id) } : null;
}

/** Qui, parmi ces joueurs, a bloqué l'auteur ? */
const blockersOf = async (author, ids) => (await all('SELECT user_id FROM blocks WHERE blocked_id = $1 AND user_id = ANY($2)', [author, ids])).map((r) => r.user_id);

async function addMessage(conversationId, author, body) {
  const row = await one(
    `INSERT INTO messages (conversation_id, author_id, body) VALUES ($1, $2, $3)
     RETURNING id, created_at, (SELECT username FROM profiles WHERE user_id = $2) AS username`,
    [conversationId, author, body],
  );
  await pool.query('UPDATE conversations SET last_message_at = now() WHERE id = $1', [conversationId]);
  await markRead(author, conversationId, row.id);
  return { id: Number(row.id), auteurId: author, auteur: row.username, texte: body, date: row.created_at };
}

/** Page d'historique, du plus ancien au plus récent. La jointure garantit que le lecteur est membre. */
async function listMessages(userId, conversationId, before) {
  if (!UUID.test(conversationId)) return [];
  const rows = await all(
    `SELECT x.id, x.author_id, p.username, x.body, x.created_at FROM messages x
     JOIN conversation_members m ON m.conversation_id = x.conversation_id AND m.user_id = $1
     LEFT JOIN profiles p ON p.user_id = x.author_id
     WHERE x.conversation_id = $2 AND ($3::bigint IS NULL OR x.id < $3)
       AND NOT EXISTS (SELECT 1 FROM blocks b WHERE b.user_id = $1 AND b.blocked_id = x.author_id)
     ORDER BY x.id DESC LIMIT ${PAGE}`,
    [userId, conversationId, before],
  );
  return rows.reverse().map((r) => ({ id: Number(r.id), auteurId: r.author_id, auteur: r.username, texte: r.body, date: r.created_at }));
}

const markRead = (userId, conversationId, lastId) => pool.query(
  'UPDATE conversation_members SET last_read_id = greatest(last_read_id, $3) WHERE conversation_id = $1 AND user_id = $2',
  [conversationId, userId, lastId],
);
const leaveGroup = (userId, id) => did(
  `DELETE FROM conversation_members m USING conversations c
   WHERE c.id = m.conversation_id AND c.kind = 'groupe' AND m.conversation_id = $1 AND m.user_id = $2`,
  [id, userId],
);

// --- Invitations -----------------------------------------------------------------

const invite = (gameId, from, to) => pool.query(
  `INSERT INTO game_invitations (game_id, to_user, from_user) VALUES ($1, $2, $3)
   ON CONFLICT (game_id, to_user) DO UPDATE SET from_user = EXCLUDED.from_user, created_at = now()`,
  [gameId, to, from],
);
const listInvitations = (userId) => all(
  `SELECT i.game_id AS "gameId", i.created_at AS date, i.from_user AS "deId", p.username AS de, p.avatar
   FROM game_invitations i JOIN profiles p ON p.user_id = i.from_user
   WHERE i.to_user = $1 AND i.created_at > now() - interval '1 day' ORDER BY i.created_at DESC`,
  [userId],
);
const takeInvitation = (userId, gameId) => one(
  "DELETE FROM game_invitations WHERE to_user = $1 AND game_id = $2 RETURNING from_user, created_at > now() - interval '1 day' AS fraiche",
  [userId, gameId],
);

// --- Notifications -----------------------------------------------------------------

/** Le même sujet qui revient remplace l'ancienne notification et redevient non lu. */
async function addNotification(userId, type, ref, from, title = '') {
  await pool.query("DELETE FROM notifications WHERE user_id = $1 AND created_at < now() - interval '30 days'", [userId]);
  await pool.query(
    `INSERT INTO notifications (user_id, type, ref, from_user, title) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id, type, ref) DO UPDATE SET from_user = EXCLUDED.from_user, title = EXCLUDED.title, read = false, created_at = now()`,
    [userId, type, ref, from, title],
  );
}
const listNotifications = (userId) => all(
  `SELECT n.type || ':' || n.ref AS id, n.type, n.ref, n.title AS titre, n.read AS lue, n.created_at AS date, n.from_user AS "deId", p.username AS de
   FROM notifications n JOIN profiles p ON p.user_id = n.from_user
   WHERE n.user_id = $1 ORDER BY n.created_at DESC LIMIT 50`,
  [userId],
);
const dropNotification = (userId, type, ref) => pool.query('DELETE FROM notifications WHERE user_id = $1 AND type = $2 AND ref = $3', [userId, type, ref]);
const readNotifications = (userId) => did('UPDATE notifications SET read = true WHERE user_id = $1 AND NOT read', [userId]);

module.exports = {
  UUID, touchProfile, seen, getProfile, findByName, setAvatar, searchPlayers,
  listRelations, listFriendIds, areFriends, isBlocked, listBlocked, requestFriend, acceptFriend, removeFriend, block, unblock,
  openPrivate, createGroup, listConversations, getConversation, membersFor, blockersOf, addMessage, listMessages, markRead, leaveGroup,
  invite, listInvitations, takeInvitation,
  addNotification, listNotifications, dropNotification, readNotifications,
};
