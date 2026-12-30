/** Sauvegarder, recharger et terminer une partie. */
const repo = require('../db/savesRepo');
const { recordMatch } = require('../db/statsRepo');
const { STATE_FORMAT, getSession, getWorld, getParty, getActiveParty, exportState, importState } = require('./sessionStore');
const { getGame, restoreGame, advanceTurn, activeGameOf } = require('./gameRegistry');
const { WORLD, OBJECTIVE, get, nameOf, placeName } = require('./content');
const { activeSteps } = require('./quests');
const { cleanText } = require('../security/validate');

const MAX_MANUAL = 20;
const MAX_SAVE_NAME = 60;

// Ce qui décrit la table. Les messages du salon n'ont pas leur place dans une sauvegarde.
function tableOf(game) {
  const { gameId, mode, maxPlayers, hostUserId, visibilite, passwordHash, titre, universeId, playerIds, createdAt, combat, combatLog, lobby } = game;
  return { gameId, mode, maxPlayers, hostUserId, visibilite, passwordHash, titre, universeId, playerIds, createdAt, combat, combatLog, lobby: { players: lobby.players, messages: [], started: true } };
}

/** Aperçu affiché dans la liste : lu sans ouvrir la sauvegarde. */
function summarize(game) {
  const world = getWorld(game.gameId);
  const session = getSession(game.gameId, game.hostUserId);
  const host = session.player;
  return {
    titre: game.titre,
    mode: game.mode,
    tour: world.tour,
    secondes: world.secondes,
    lieuId: host.playerStats.location,
    lieu: placeName(host.playerStats.location),
    personnageId: host.personnageId,
    personnage: nameOf('character', host.personnageId) || 'Aventurier',
    pv: host.playerStats.hp,
    pvMax: host.playerStats.max_hp,
    objectif: activeSteps(session)[0]?.texte || OBJECTIVE?.name || '',
    fin: world.fin?.resultat || null,
    joueurs: getParty(game.gameId).map(({ userId, player }) => ({
      id: userId,
      username: player.username || userId,
      personnage: nameOf('character', player.personnageId) || 'Aventurier',
    })),
  };
}

const snapshot = (game) => ({
  ownerId: String(game.hostUserId),
  gameId: game.gameId,
  format: STATE_FORMAT,
  summary: summarize(game),
  state: { game: structuredClone(tableOf(game)), ...exportState(game.gameId) },
});

/** Une seule case par partie, réécrite à chaque tour. N'interrompt jamais le jeu. */
async function autosave(gameId) {
  const game = getGame(gameId);
  if (!game?.lobby?.started || getWorld(gameId).fin) return;
  try {
    await repo.upsertAuto({ ...snapshot(game), name: game.titre });
  } catch (err) {
    console.error('autosave', gameId, err.message);
  }
}

async function saveNow(gameId, userId, name) {
  const game = getGame(gameId);
  if (!game?.lobby?.started) return { ok: false, error: 'Partie introuvable.' };
  if (String(game.hostUserId) !== String(userId)) return { ok: false, error: 'Seul l’hôte peut sauvegarder la partie.' };
  if (game.combat?.busy) return { ok: false, error: 'Attends la fin de l’action en cours.' };
  if (getWorld(gameId).fin) return { ok: false, error: 'Cette histoire est terminée.' };
  const summary = summarize(game);
  const label = cleanText(name, MAX_SAVE_NAME) || `${summary.lieu}, tour ${summary.tour}`;
  const save = await repo.insertManual({ ...snapshot(game), name: label, max: MAX_MANUAL });
  return save ? { ok: true, save } : { ok: false, error: `Tu as déjà ${MAX_MANUAL} sauvegardes. Supprimes-en une d’abord.` };
}

/** Remet la table dans l'état de la sauvegarde. Le propriétaire a déjà été vérifié par la requête. */
async function loadSave(userId, saveId) {
  if (activeGameOf(userId)) return { ok: false, status: 409, error: 'Tu es déjà dans une partie. Quitte-la avant de reprendre une sauvegarde.' };
  const save = await repo.getSave(String(userId), saveId);
  if (!save) return { ok: false, status: 404, error: 'Sauvegarde introuvable.' };
  if (save.format > STATE_FORMAT) return { ok: false, status: 409, error: 'Cette sauvegarde vient d’une version plus récente du jeu.' };
  const table = save.state?.game;
  if (!table?.gameId || String(table.hostUserId) !== String(userId)) return { ok: false, status: 409, error: 'Cette sauvegarde est illisible.' };
  if (getGame(table.gameId)?.combat?.busy) return { ok: false, status: 409, error: 'Une action est en cours dans cette partie. Réessaie dans un instant.' };
  importState(table.gameId, save.state);
  return { ok: true, game: restoreGame(table) };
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
      gameId,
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
    if (world.fin.resultat === 'victoire') await repo.deleteAuto(gameId);
  } catch (err) {
    console.error('close game', gameId, err.message);
  }
}

module.exports = {
  autosave, saveNow, loadSave, renameSave, nextTurn, closeGame,
  listSaves: (userId) => repo.listSaves(String(userId)),
  deleteSave: (userId, id) => repo.deleteSave(String(userId), id),
};
