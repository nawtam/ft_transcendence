/** Historique des parties terminées et statistiques du joueur. */
const { pool } = require('./gamesRepo');

const XP_PER_LEVEL = 500;
const levelOf = (xp) => 1 + Math.floor(xp / XP_PER_LEVEL);

/**
 * Inscrit une partie terminée. Une même partie ne compte qu'une fois : après un
 * rechargement, la deuxième fin est ignorée. Renvoie true si elle a compté.
 */
async function recordMatch({ gameId, universe, mode, winnerId, seconds, players }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO match_history (game_id, universe_slug, game_mode, winner_id, duration_sec)
       VALUES ($1, $2, $3, $4, $5) ON CONFLICT (game_id) DO NOTHING RETURNING id`,
      [gameId, universe, mode, winnerId, seconds],
    );
    if (rows[0]) {
      for (const p of players) {
        await client.query(
          `INSERT INTO match_players (match_id, user_id, character_id, character_name, result, xp_gained)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [rows[0].id, p.userId, p.characterId, p.characterName, p.result, p.xp],
        );
      }
      // Recalculé depuis l'historique : aucun compteur ne peut dériver.
      await client.query(
        `INSERT INTO player_stat (user_id, games_played, victories, defeats, total_xp, total_duration_sec)
         SELECT p.user_id, count(*), count(*) FILTER (WHERE p.result = 'victory'), count(*) FILTER (WHERE p.result = 'defeat'),
                sum(p.xp_gained), sum(h.duration_sec)
         FROM match_players p JOIN match_history h ON h.id = p.match_id
         WHERE p.user_id = ANY($1) GROUP BY p.user_id
         ON CONFLICT (user_id) DO UPDATE SET games_played = EXCLUDED.games_played, victories = EXCLUDED.victories,
           defeats = EXCLUDED.defeats, total_xp = EXCLUDED.total_xp, total_duration_sec = EXCLUDED.total_duration_sec`,
        [players.map((p) => p.userId)],
      );
    }
    await client.query('COMMIT');
    return Boolean(rows[0]);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function getStats(userId) {
  const { rows } = await pool.query('SELECT * FROM player_stat WHERE user_id = $1', [userId]);
  const s = rows[0] || {};
  const xp = s.total_xp || 0;
  return {
    parties: s.games_played || 0,
    victoires: s.victories || 0,
    defaites: s.defeats || 0,
    xp,
    niveau: levelOf(xp),
    xpNiveau: xp % XP_PER_LEVEL,
    xpParNiveau: XP_PER_LEVEL,
    secondes: s.total_duration_sec || 0,
  };
}

async function getHistory(userId, limit = 30) {
  const { rows } = await pool.query(
    `SELECT h.game_id, h.game_mode, h.duration_sec, h.played_at, p.character_id, p.character_name, p.result, p.xp_gained,
            (SELECT array_agg(coalesce(pr.username, 'Aventurier') ORDER BY pr.username)
             FROM match_players o LEFT JOIN profiles pr ON pr.user_id = o.user_id
             WHERE o.match_id = h.id AND o.user_id <> $1) AS allies
     FROM match_players p JOIN match_history h ON h.id = p.match_id
     WHERE p.user_id = $1 ORDER BY h.played_at DESC LIMIT $2`,
    [userId, limit],
  );
  return rows.map((r) => ({
    gameId: r.game_id,
    mode: r.game_mode,
    secondes: r.duration_sec,
    date: r.played_at,
    personnageId: r.character_id,
    personnage: r.character_name,
    resultat: r.result === 'victory' ? 'victoire' : 'defaite',
    xp: r.xp_gained,
    compagnons: r.allies || [],
  }));
}

module.exports = { recordMatch, getStats, getHistory };
