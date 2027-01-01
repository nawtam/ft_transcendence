/** Avatar images, stored as JPEG in their own table so that player lists stay light. */
const { pool } = require('./gamesRepo');

/**
 * SQL expression: avatar URL of a player, or null without avatar.
 * The version changes with each upload, so browsers never show an old image.
 */
const avatarUrl = (userId) => `(SELECT '/api/game/avatars/' || a.user_id || '?v=' || (extract(epoch FROM a.updated_at) * 1000)::bigint
  FROM avatars a WHERE a.user_id = ${userId})`;

const saveAvatar = (userId, image) => pool.query(
  `INSERT INTO avatars (user_id, image) VALUES ($1, $2)
   ON CONFLICT (user_id) DO UPDATE SET image = EXCLUDED.image, updated_at = now()`,
  [userId, image],
);

const deleteAvatar = (userId) => pool.query('DELETE FROM avatars WHERE user_id = $1', [userId]);

async function readAvatar(userId) {
  const { rows } = await pool.query('SELECT image FROM avatars WHERE user_id = $1', [userId]);
  return rows[0]?.image || null;
}

module.exports = { avatarUrl, saveAvatar, deleteAvatar, readAvatar };
