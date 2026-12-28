/**
 * Routes utilisées par src/test_integration.js. Elles jouent une action sans
 * vérifier le tour ni les PA : elles ne doivent JAMAIS être ouvertes en vrai.
 *
 * Actives seulement si ROUTES_DE_TEST=1 et NODE_ENV différent de "production".
 */
const { resetGame, DEFAULT_GAME_ID, DEFAULT_USER_ID } = require('./game/sessionStore');
const { handleTurn } = require('./game/handleTurn');
const { getGame, isMember } = require('./game/gameRegistry');
const { verifyJwtFromRequest, isJwtSkipped } = require('./ws/verifyJwt');

function devRoutesEnabled() {
  return process.env.ROUTES_DE_TEST === '1' && process.env.NODE_ENV !== 'production';
}

function identify(req, res, next) {
  if (isJwtSkipped()) {
    req.userId = String(req.body?.userId || DEFAULT_USER_ID);
    return next();
  }
  const auth = verifyJwtFromRequest(req);
  if (!auth.ok) return res.status(401).json({ error: auth.error });
  req.userId = String(auth.user.sub);
  return next();
}

function registerDevRoutes(app) {
  app.post('/test-turn', identify, async (req, res, next) => {
    try {
      const gameId = req.body?.gameId || DEFAULT_GAME_ID;
      if (getGame(gameId) && !isMember(gameId, req.userId)) {
        return res.status(403).json({ error: 'Not a member of this game.' });
      }
      return res.json(await handleTurn(req.body?.message || 'Hello', req.userId, gameId));
    } catch (err) {
      return next(err);
    }
  });

  app.post('/reset-session', identify, (req, res) => {
    const gameId = req.body?.gameId || DEFAULT_GAME_ID;
    const game = getGame(gameId);
    if (game && String(game.hostUserId) !== req.userId) {
      return res.status(403).json({ error: 'Only the host can reset the session.' });
    }
    resetGame(gameId);
    return res.json({ ok: true, gameId });
  });
}

module.exports = { registerDevRoutes, devRoutesEnabled };
