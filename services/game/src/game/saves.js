/** Sauvegarder, recharger et terminer une partie. */
const repo = require('../db/savesRepo');
const { recordMatch } = require('../db/statsRepo');
const { STATE_FORMAT, getSession, getWorld, getParty, getActiveParty, exportState, enqueue } = require('./sessionStore');
const { getGame, isMember, createGame, ensureLobbyPlayer, setLobbyReady, startLobby, advanceTurn, activeGameOf } = require('./gameRegistry');
const { WORLD, OBJECTIVE, get, nameOf, placeName } = require('./content');
const { heroCard, prepareResume } = require('./resume');
const { activeSteps } = require('./quests');
const { cleanText } = require('../security/validate');

const MAX_MANUAL = 20;
const MAX_SAVE_NAME = 60;

// Ce qui décrit la table. Les messages du salon n'ont pas leur place dans une sauvegarde.
function tableOf(game) {
  const { gameId, origineId, mode, titre, universeId, playerIds, combat, combatLog, lobby } = game;
  return { gameId, origineId, mode, titre, universeId, playerIds, combat, combatLog, lobby: { players: lobby.players } };
}

/** Aperçu affiché dans la liste, vu par le joueur qui sauvegarde : lu sans ouvrir la sauvegarde. */
function summarize(game, userId) {
  const world = getWorld(game.gameId);
  const session = getSession(game.gameId, userId);
  const { player } = session;
  return {
    titre: game.titre,
    mode: game.mode,
    tour: world.tour,
    secondes: world.secondes,
    lieuId: player.playerStats.location,
    lieu: placeName(player.playerStats.location),
    personnageId: player.personnageId,
    personnage: nameOf('character', player.personnageId) || 'Aventurier',
    pv: player.playerStats.hp,
    pvMax: player.playerStats.max_hp,
    objectif: activeSteps(session)[0]?.texte || OBJECTIVE?.name || '',
    fin: world.fin?.resultat || null,
    joueurs: getParty(game.gameId).map((m) => heroCard(m.userId, m.player)),
  };
}

/** La table entière à cet instant : tous les joueurs, même celui qui vient de partir. */
const snapshot = (game, ownerId) => ({
  ownerId: String(ownerId),
  gameId: game.gameId,
  format: STATE_FORMAT,
  summary: summarize(game, ownerId),
  state: { game: structuredClone(tableOf(game)), ...exportState(game.gameId) },
});

/** Une seule case par partie, réécrite à chaque tour. N'interrompt jamais le jeu. */
async function autosave(gameId) {
  const game = getGame(gameId);
  if (!game?.lobby?.started || getWorld(gameId).fin) return;
  const taken = { ...snapshot(game, game.hostUserId), name: game.titre };
  await enqueue(gameId, () => repo.upsertAuto(taken));
}

/** « Quitter sans sauvegarder » : le dernier joueur parti, la sauvegarde automatique s'efface aussi. */
const dropAutosave = (gameId) => enqueue(gameId, () => repo.deleteAuto(gameId));

/** N'importe quel joueur de la table peut garder ce moment. La sauvegarde est à lui. */
async function saveNow(gameId, userId, name) {
  const game = getGame(gameId);
  if (!game?.lobby?.started) return { ok: false, error: 'Partie introuvable.' };
  if (!isMember(gameId, userId)) return { ok: false, error: 'Tu ne fais plus partie de cette partie.' };
  if (game.combat?.busy) return { ok: false, error: 'Attends la fin de l’action en cours.' };
  if (getWorld(gameId).fin) return { ok: false, error: 'Cette histoire est terminée.' };
  const taken = snapshot(game, userId);
  const label = cleanText(name, MAX_SAVE_NAME) || `${taken.summary.lieu}, tour ${taken.summary.tour}`;
  const save = await repo.insertManual({ ...taken, name: label, max: MAX_MANUAL });
  return save ? { ok: true, save } : { ok: false, error: `Tu as déjà ${MAX_MANUAL} sauvegardes. Supprimes-en une d’abord.` };
}

/**
 * Ouvre un lobby de reprise. La partie d'origine, si elle continue sans ce joueur,
 * n'est pas touchée. Le propriétaire est vérifié par la requête.
 */
async function loadSave(userId, username, saveId) {
  if (activeGameOf(userId)) return { ok: false, status: 409, error: 'Tu es déjà dans une partie. Quitte-la avant de reprendre une sauvegarde.' };
  const save = await repo.getSave(String(userId), saveId);
  if (!save) return { ok: false, status: 404, error: 'Sauvegarde introuvable.' };
  if (save.format > STATE_FORMAT) return { ok: false, status: 409, error: 'Cette sauvegarde vient d’une version plus récente du jeu.' };
  const { game: table, players } = save.state || {};
  if (!table?.gameId || !players?.[userId]) return { ok: false, status: 409, error: 'Cette sauvegarde est illisible.' };

  const created = await createGame({
    mode: table.mode,
    maxPlayers: Object.keys(players).length,
    hostUserId: userId,
    visibilite: 'prive',
    titre: table.titre,
    universeId: table.universeId,
    reprise: prepareResume(save),
  });
  if (!created.ok) return { status: 409, ...created };
  const { game } = created;
  ensureLobbyPlayer(game, userId, username);
  // En solo, il n'y a personne à attendre.
  if (game.mode === 'solo') {
    setLobbyReady(game.gameId, userId, true);
    startLobby(game.gameId, userId);
  }
  return { ok: true, game };
}

async function renameSave(userId, saveId, name) {
  const label = cleanText(name, MAX_SAVE_NAME);
  if (!label) return { ok: false, status: 400, error: `Le nom doit faire entre 1 et ${MAX_SAVE_NAME} caractères.` };
  const save = await repo.renameSave(String(userId), saveId, label);
  return save ? { ok: true, save } : { ok: false, status: 404, error: 'Sauvegarde introuvable.' };
}

/** Passe au joueur suivant, puis sauvegarde. */
function nextTurn(gameId) {
  const advanced = advanceTurn(gameId);
  if (advanced.ok) autosave(gameId);
  return advanced;
}

/** Inscrit la fin dans l'historique. Après une victoire, il n'y a plus rien à reprendre. */
async function closeGame(gameId) {
  const game = getGame(gameId);
  const world = getWorld(gameId);
  if (!game || !world.fin) return;
  const winners = world.fin.gagnants || [];
  try {
    await recordMatch({
      gameId: game.origineId || gameId,
      universe: WORLD.slug,
      mode: game.mode,
      winnerId: winners[0] || null,
      seconds: world.secondes,
      players: getActiveParty(gameId).map(({ userId, player }) => ({
        userId,
        characterId: player.personnageId,
        characterName: get('character', player.personnageId)?.name || 'Aventurier',
        result: winners.includes(userId) ? 'victory' : 'defeat',
        xp: player.xp,
      })),
    });
    if (world.fin.resultat === 'victoire') await dropAutosave(gameId);
  } catch (err) {
    console.error('close game', gameId, err.message);
  }
}

module.exports = {
  autosave, dropAutosave, saveNow, loadSave, renameSave, nextTurn, closeGame,
  listSaves: (userId) => repo.listSaves(String(userId)),
  deleteSave: (userId, id) => repo.deleteSave(String(userId), id),
};
