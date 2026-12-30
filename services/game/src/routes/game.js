/** Contenu public, nouvelle partie en solo et sauvegardes. */
const { publicCharacters, characterId, RULES, WORLD, OBJECTIVE } = require('../game/content');
const { createGame, setLobbyPick, setLobbyReady, startLobby, toPublicGame, ensureLobbyPlayer } = require('../game/gameRegistry');
const { validatePoints } = require('../game/setup');
const { cleanText, cleanId } = require('../security/validate');
const { autosave, listSaves, loadSave, renameSave, deleteSave } = require('../game/saves');
const { settleTable, refreshPlayers } = require('../ws/table');
const { limits } = require('../security/rateLimit');

const content = {
  univers: { id: WORLD.slug, nom: WORLD.universe.name, description: WORLD.universe.description || '' },
  objectif: OBJECTIVE && { nom: OBJECTIVE.name, description: OBJECTIVE.description, difficulte: OBJECTIVE.difficulty, xp: OBJECTIVE.reward.xp },
  personnages: publicCharacters(),
  repartition: { points: RULES.joueur.points_a_repartir, max: RULES.joueur.bonus_max_par_statistique },
  lieux: Object.entries(WORLD.places).map(([id, p]) => ({ id, nom: p.name, description: p.description, asset: p.asset })),
};

function registerGameRoutes(app, { requireAuth, tooMany, onLoaded }) {
  app.get('/content', requireAuth, (req, res) => res.json(content));

  // Nouvelle partie en solo : tout est choisi d'un coup, la partie démarre aussitôt.
  app.post('/solo', requireAuth, async (req, res, next) => {
    try {
      const quota = limits.createGame.take(req.userId);
      if (!quota.ok) return tooMany(res, quota.retryAfter, 'Tu as créé beaucoup de parties. Réessaie dans quelques minutes.');
      const { personnageId, points, titre } = req.body || {};
      const character = cleanId(personnageId) && characterId(personnageId);
      if (!character) return res.status(400).json({ error: 'Choisis un personnage.' });
      const spread = validatePoints(points);
      if (!spread.ok) return res.status(400).json({ error: spread.error });

      const created = await createGame({ mode: 'solo', hostUserId: req.userId, titre: cleanText(titre, 60) || 'Aventure solo', universeId: WORLD.slug });
      if (!created.ok) return res.status(created.status || 400).json({ error: created.error });
      const { game } = created;
      ensureLobbyPlayer(game, req.userId, req.username);
      setLobbyPick(game.gameId, req.userId, character, spread.value);
      setLobbyReady(game.gameId, req.userId, true);
      const started = startLobby(game.gameId, req.userId);
      if (!started.ok) return res.status(400).json({ error: started.error });
      await autosave(game.gameId);
      refreshPlayers(req.userId);
      return res.status(201).json(toPublicGame(game, req.userId));
    } catch (err) {
      return next(err);
    }
  });

  app.get('/saves', requireAuth, async (req, res, next) => {
    try {
      res.json({ sauvegardes: await listSaves(req.userId) });
    } catch (err) {
      next(err);
    }
  });

  app.post('/saves/:id/load', requireAuth, async (req, res, next) => {
    try {
      const quota = limits.save.take(req.userId);
      if (!quota.ok) return tooMany(res, quota.retryAfter, 'Trop de chargements à la suite. Attends un peu.');
      const loaded = await loadSave(req.userId, req.username, req.params.id);
      if (!loaded.ok) return res.status(loaded.status).json({ error: loaded.error });
      settleTable(loaded.game.gameId);
      refreshPlayers(req.userId);
      onLoaded?.(loaded.game, req.userId);
      return res.json(toPublicGame(loaded.game, req.userId));
    } catch (err) {
      return next(err);
    }
  });

  app.post('/saves/:id/rename', requireAuth, async (req, res, next) => {
    try {
      const renamed = await renameSave(req.userId, req.params.id, req.body?.nom);
      if (!renamed.ok) return res.status(renamed.status).json({ error: renamed.error });
      return res.json(renamed.save);
    } catch (err) {
      return next(err);
    }
  });

  app.post('/saves/:id/delete', requireAuth, async (req, res, next) => {
    try {
      if (!(await deleteSave(req.userId, req.params.id))) return res.status(404).json({ error: 'Sauvegarde introuvable.' });
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  });
}

module.exports = { registerGameRoutes };
