/** Historique des parties terminées et statistiques du joueur. */
const { pool } = require('./gamesRepo');
const { avatarUrl } = require('./avatarsRepo');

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
    `SELECT h.id, h.game_id, h.game_mode, h.duration_sec, h.played_at, p.character_id, p.character_name, p.result, p.xp_gained,
            (SELECT array_agg(coalesce(pr.username, 'Aventurier') ORDER BY pr.username)
             FROM match_players o LEFT JOIN profiles pr ON pr.user_id = o.user_id
             WHERE o.match_id = h.id AND o.user_id <> $1) AS allies
     FROM match_players p JOIN match_history h ON h.id = p.match_id
     WHERE p.user_id = $1 ORDER BY h.played_at DESC LIMIT $2`,
    [userId, limit],
  );
  return rows.map((r) => ({
    id: r.id,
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

/** Une partie terminée et tous ses joueurs, ou null. */
async function getMatch(id) {
  const { rows } = await pool.query(
    `SELECT h.id, h.game_mode, h.duration_sec, h.played_at, p.user_id, p.character_id, p.character_name, p.result, p.xp_gained,
            coalesce(pr.username, 'Aventurier') AS username, ${avatarUrl('p.user_id')} AS avatar
     FROM match_history h JOIN match_players p ON p.match_id = h.id LEFT JOIN profiles pr ON pr.user_id = p.user_id
     WHERE h.id = $1 ORDER BY p.xp_gained DESC, username`,
    [id],
  );
  if (!rows.length) return null;
  const [first] = rows;
  return {
    id: first.id,
    mode: first.game_mode,
    secondes: first.duration_sec,
    date: first.played_at,
    joueurs: rows.map((r) => ({
      id: r.user_id,
      pseudo: r.username,
      avatar: r.avatar,
      personnageId: r.character_id,
      personnage: r.character_name,
      resultat: r.result === 'victory' ? 'victoire' : 'defaite',
      xp: r.xp_gained,
    })),
  };
}

/**
 * Les cent premiers, par victoires puis par taux de victoire. Le demandeur et ses amis
 * y figurent toujours, à leur vrai rang ; les autres comptes sans partie restent invisibles.
 */
async function getLeaderboard(userId, friendIds, limit = 100) {
  const { rows } = await pool.query(
    `SELECT * FROM (
       SELECT p.user_id AS id, p.username AS pseudo, ${avatarUrl('p.user_id')} AS avatar, coalesce(s.games_played, 0) AS parties, coalesce(s.victories, 0) AS victoires,
              coalesce(s.defeats, 0) AS defaites, coalesce(s.total_xp, 0) AS xp,
              row_number() OVER (ORDER BY coalesce(s.victories, 0) DESC, coalesce(s.victories::float / nullif(s.games_played, 0), 0) DESC,
                                          coalesce(s.total_xp, 0) DESC, lower(p.username))::int AS rang
       FROM profiles p LEFT JOIN player_stat s USING (user_id)
       WHERE s.games_played > 0 OR p.user_id = ANY($1)
     ) classement
     WHERE rang <= $2 OR id = ANY($1) ORDER BY rang`,
    [[userId, ...friendIds], limit],
  );
  return rows.map(({ xp, ...r }) => ({ ...r, niveau: levelOf(xp) }));
}

module.exports = { recordMatch, getStats, getHistory, getMatch, getLeaderboard };
