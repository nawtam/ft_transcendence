/**
 * Sauvegardes. Chaque requête filtre sur le propriétaire : demander la sauvegarde
 * d'un autre revient exactement à demander une sauvegarde qui n'existe pas.
 */
const { pool } = require('./gamesRepo');

const MAX_AUTO = 20;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const toSave = (row) => ({
  id: row.id,
  gameId: row.game_id,
  type: row.kind,
  nom: row.name,
  format: row.format,
  resume: row.summary,
  creeLe: row.created_at,
  majLe: row.updated_at,
});
const COLUMNS = 'id, game_id, kind, name, format, summary, created_at, updated_at';

async function upsertAuto({ ownerId, gameId, name, format, summary, state }) {
  await pool.query(
    `INSERT INTO saves (owner_id, game_id, kind, name, format, summary, state)
     VALUES ($1, $2, 'auto', $3, $4, $5::jsonb, $6::jsonb)
     ON CONFLICT (game_id) WHERE kind = 'auto' DO UPDATE
       SET owner_id = EXCLUDED.owner_id, name = EXCLUDED.name, format = EXCLUDED.format,
           summary = EXCLUDED.summary, state = EXCLUDED.state, updated_at = now()`,
    [ownerId, gameId, name, format, JSON.stringify(summary), JSON.stringify(state)],
  );
  // Les plus anciennes s'effacent : sans limite, chaque partie oubliée resterait en base.
  await pool.query(
    `DELETE FROM saves WHERE owner_id = $1 AND kind = 'auto' AND id NOT IN (
       SELECT id FROM saves WHERE owner_id = $1 AND kind = 'auto' ORDER BY updated_at DESC LIMIT ${MAX_AUTO})`,
    [ownerId],
  );
}

/** Le plafond est vérifié dans la même requête que l'ajout, pour résister aux envois simultanés. */
async function insertManual({ ownerId, gameId, name, format, summary, state, max }) {
  const { rows } = await pool.query(
    `INSERT INTO saves (owner_id, game_id, kind, name, format, summary, state)
     SELECT $1, $2, 'manuelle', $3, $4, $5::jsonb, $6::jsonb
     WHERE (SELECT count(*) FROM saves WHERE owner_id = $1 AND kind = 'manuelle') < $7
     RETURNING ${COLUMNS}`,
    [ownerId, gameId, name, format, JSON.stringify(summary), JSON.stringify(state), max],
  );
  return rows[0] ? toSave(rows[0]) : null;
}

async function listSaves(ownerId) {
  const { rows } = await pool.query(`SELECT ${COLUMNS} FROM saves WHERE owner_id = $1 ORDER BY updated_at DESC`, [ownerId]);
  return rows.map(toSave);
}

async function getSave(ownerId, id) {
  if (!UUID.test(id)) return null;
  const { rows } = await pool.query(`SELECT ${COLUMNS}, state FROM saves WHERE id = $2 AND owner_id = $1`, [ownerId, id]);
  return rows[0] ? { ...toSave(rows[0]), state: rows[0].state } : null;
}

async function renameSave(ownerId, id, name) {
  if (!UUID.test(id)) return null;
  const { rows } = await pool.query(
    `UPDATE saves SET name = $3 WHERE id = $2 AND owner_id = $1 AND kind = 'manuelle' RETURNING ${COLUMNS}`,
    [ownerId, id, name],
  );
  return rows[0] ? toSave(rows[0]) : null;
}

async function deleteSave(ownerId, id) {
  if (!UUID.test(id)) return false;
  const { rowCount } = await pool.query('DELETE FROM saves WHERE id = $2 AND owner_id = $1', [ownerId, id]);
  return rowCount > 0;
}

async function deleteAuto(gameId) {
  await pool.query("DELETE FROM saves WHERE game_id = $1 AND kind = 'auto'", [gameId]);
}

module.exports = { upsertAuto, insertManual, listSaves, getSave, renameSave, deleteSave, deleteAuto };
