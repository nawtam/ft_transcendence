const { randomInt } = require('crypto');
const { resetGame, getPlayer, getWorld, persistSession } = require('./sessionStore');
const { characterId, get, placeName, CLASS_LABELS } = require('./content');
const { prepareGame, seatPlayer, validatePoints } = require('./setup');
const { saveGame } = require('../db/gamesRepo');
const { hashPassword, verifyPassword, needsRehash } = require('../security/passwords');
const { validatePick, cleanText, MAX_CHAT } = require('../security/validate');

const games = new Map();

const classLabel = (id) => CLASS_LABELS[get('character', id)?.type] || '';

function persist(game) {
  if (!game) return;
  saveGame(game).catch((err) => console.error('save game', game.gameId, err.message));
}

function hydrateGames(list) {
  games.clear();
  for (const game of list) {
    if (!game?.gameId) continue;
    // Un arrêt en pleine action laissait la partie bloquée sur « busy ».
    if (game.combat) game.combat.busy = false;
    // Écarte les choix de personnage invalides enregistrés avant les contrôles.
    for (const player of Object.values(game.lobby?.players || {})) {
      const pick = validatePick(player.personnageId);
      player.personnageId = pick.ok ? characterId(pick.value) : null;
      player.classe = classLabel(player.personnageId);
    }
    games.set(game.gameId, game);
  }
}

// Sans caractères qui se confondent (0/o, 1/l/i), car le code se recopie à la main.
const CODE_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';

function createGameId() {
  let code = '';
  for (let i = 0; i < 12; i += 1) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return `game-${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8)}`;
}

function ensureLobby(game) {
  if (!game.lobby) {
    game.lobby = {
      players: {},
      messages: [],
      started: false,
    };
  }
  return game.lobby;
}

function ensureLobbyPlayer(game, userId, username = null) {
  const lobby = ensureLobby(game);
  const id = String(userId);
  if (!lobby.players[id]) {
    lobby.players[id] = {
      id,
      username: username || id,
      ready: false,
      personnageId: null,
      classe: '',
    };
  } else if (username) {
    lobby.players[id].username = username;
  }
  return lobby.players[id];
}

function toLobbyState(game) {
  if (!game) return null;
  const lobby = ensureLobby(game);
  return {
    type: 'lobby_state',
    gameId: game.gameId,
    hostUserId: String(game.hostUserId),
    started: lobby.started,
    messages: lobby.messages || [],
    players: game.playerIds.map((id) => {
      const p = lobby.players[String(id)] || {
        id: String(id),
        username: String(id),
        ready: false,
        personnageId: null,
        classe: '',
      };
      return { ...p, id: String(p.id) };
    }),
  };
}

function ensureCombat(game) {
  if (!game.combat) {
    game.combat = {
      currentTurnUserId: null,
      busy: false,
      turnIndex: 0,
      paByUser: {},
      maxPa: 3,
    };
  }
  return game.combat;
}

function toTurnState(game) {
  const combat = ensureCombat(game);
  return {
    type: 'turn_state',
    gameId: game.gameId,
    currentTurnUserId: combat.currentTurnUserId,
    busy: combat.busy,
    maxPa: combat.maxPa,
    paByUser: { ...combat.paByUser },
    tour: getWorld(game.gameId).tour,
    players: (game.playerIds || []).map((id) => {
      const p = game.lobby?.players?.[String(id)];
      return { id: String(id), username: p?.username || String(id) };
    }),
  };
}

function initTurns(gameId) {
  const game = games.get(gameId);
  if (!game) return { ok: false, error: 'Game not found.' };
  const combat = ensureCombat(game);
  const ids = game.playerIds.map(String);
  combat.turnIndex = 0;
  combat.busy = false;
  combat.currentTurnUserId = ids[0] || null;
  combat.paByUser = {};
  for (const id of ids) {
    combat.paByUser[id] = combat.maxPa;
  }
  persist(game);
  return { ok: true, state: toTurnState(game) };
}

function canAct(gameId, userId) {
  const game = games.get(gameId);
  if (!game || !game.lobby?.started) {
    return { ok: false, error: 'Game has not started.' };
  }
  if (getWorld(gameId).fin) return { ok: false, error: 'Cette histoire est terminée.' };
  if (getPlayer(gameId, userId).mort) return { ok: false, error: 'Ton personnage est tombé.' };
  const combat = ensureCombat(game);
  if (combat.busy) {
    return { ok: false, error: 'A turn is already being resolved.' };
  }
  if (String(combat.currentTurnUserId) !== String(userId)) {
    return { ok: false, error: 'Not your turn.' };
  }
  const pa = combat.paByUser[String(userId)] ?? 0;
  if (pa <= 0) {
    return { ok: false, error: 'No action points left. End your turn.' };
  }
  return { ok: true, pa, combat, game };
}

function setBusy(gameId, busy) {
  const game = games.get(gameId);
  if (!game) return;
  ensureCombat(game).busy = Boolean(busy);
  persist(game);
}

function spendPa(gameId, userId, cost) {
  const game = games.get(gameId);
  if (!game) return { ok: false, error: 'Game not found.' };
  const combat = ensureCombat(game);
  const id = String(userId);
  const next = (combat.paByUser[id] ?? 0) - Number(cost);
  if (next < 0) return { ok: false, error: 'Not enough action points.' };
  combat.paByUser[id] = next;
  persist(game);
  return { ok: true, pa: next, state: toTurnState(game) };
}

function advanceTurn(gameId) {
  const game = games.get(gameId);
  if (!game) return { ok: false, error: 'Game not found.' };
  const combat = ensureCombat(game);
  const ids = game.playerIds.map(String);
  if (ids.length === 0) return { ok: false, error: 'No players.' };

  // Les héros tombés sont sautés ; un tour de table complet compte pour un tour de jeu.
  for (let n = 0; n < ids.length; n += 1) {
    combat.turnIndex = (combat.turnIndex + 1) % ids.length;
    if (combat.turnIndex === 0) getWorld(gameId).tour += 1;
    if (!getPlayer(gameId, ids[combat.turnIndex]).mort) break;
  }
  persistSession(gameId, ids[combat.turnIndex]);
  combat.currentTurnUserId = ids[combat.turnIndex];
  combat.busy = false;
  for (const id of ids) {
    combat.paByUser[id] = combat.maxPa;
  }
  persist(game);
  return { ok: true, state: toTurnState(game) };
}

function setLobbyReady(gameId, userId, ready) {
  const game = games.get(gameId);
  if (!game) return { ok: false, error: 'Game not found.' };
  if (!game.playerIds.map(String).includes(String(userId))) {
    return { ok: false, error: 'Not a member of this game.' };
  }
  const player = ensureLobbyPlayer(game, userId);
  player.ready = Boolean(ready);
  persist(game);
  return { ok: true, state: toLobbyState(game) };
}

function setLobbyPick(gameId, userId, personnageId, points = null) {
  const game = games.get(gameId);
  if (!game) return { ok: false, error: 'Game not found.' };
  if (!game.playerIds.map(String).includes(String(userId))) {
    return { ok: false, error: 'Not a member of this game.' };
  }

  if (game.lobby?.started) return { ok: false, error: 'La partie a déjà commencé.' };
  const pick = validatePick(personnageId);
  if (!pick.ok) return pick;
  const id = pick.value && characterId(pick.value);
  if (pick.value && !id) return { ok: false, error: 'Personnage inconnu.' };
  const spread = validatePoints(points);
  if (!spread.ok) return spread;

  const lobby = ensureLobby(game);
  const pris = id && Object.values(lobby.players).some((p) => p.id !== String(userId) && p.personnageId === id);
  if (pris) return { ok: false, error: 'Character already taken.' };

  const player = ensureLobbyPlayer(game, userId);
  Object.assign(player, { personnageId: id || null, classe: classLabel(id), points: spread.value });
  persist(game);
  return { ok: true, state: toLobbyState(game) };
}

function addLobbyChat(gameId, userId, text) {
  const game = games.get(gameId);
  if (!game) return { ok: false, error: 'Game not found.' };
  if (!game.playerIds.map(String).includes(String(userId))) {
    return { ok: false, error: 'Not a member of this game.' };
  }
  const clean = cleanText(text, MAX_CHAT);
  if (!clean) return { ok: false, error: `Un message fait entre 1 et ${MAX_CHAT} caractères.` };

  const player = ensureLobbyPlayer(game, userId);
  const message = {
    id: `${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    userId: String(userId),
    username: player.username,
    text: clean,
  };

  const lobby = ensureLobby(game);
  lobby.messages.push(message);
  if (lobby.messages.length > 50) lobby.messages.shift();

  persist(game);
  return { ok: true, message, state: toLobbyState(game) };
}

async function createGame({
  mode = 'solo',
  maxPlayers = 1,
  hostUserId = 'dev-user',
  visibilite = 'public',
  password = null,
  titre = null,
  universeId = null,
} = {}) {
  let passwordHash = null;
  if (visibilite === 'prive') {
    const pwd = typeof password === 'string' ? password.trim() : '';
    if (!pwd) {
      return { ok: false, error: 'Password required for private games.' };
    }
    passwordHash = await hashPassword(pwd);
  } else {
    visibilite = 'public';
  }

  const gameId = createGameId();
  const meta = {
    gameId,
    mode,
    maxPlayers: mode === 'solo' ? 1 : maxPlayers,
    hostUserId: String(hostUserId),
    visibilite,
    passwordHash,
    titre: typeof titre === 'string' && titre.trim() ? titre.trim() : `Partie ${gameId}`,
    universeId: universeId || null,
    playerIds: [],
    createdAt: new Date().toISOString(),
  };

  games.set(gameId, meta);
  resetGame(gameId);
  meta.playerIds.push(String(hostUserId));
  getPlayer(gameId, String(hostUserId));
  persistSession(gameId, String(hostUserId));
  ensureLobbyPlayer(meta, hostUserId);
  persist(meta);

  return { ok: true, game: meta };
}

function toPublicGame(game, viewerId = null) {
  if (!game) return null;
  // Partie privée vue par quelqu'un qui n'y est pas : juste de quoi la rejoindre.
  if (game.visibilite === 'prive' && !isMember(game.gameId, viewerId)) {
    return {
      gameId: game.gameId,
      mode: game.mode,
      maxPlayers: game.maxPlayers,
      visibilite: game.visibilite,
      universeId: game.universeId,
      nbJoueurs: game.playerIds.length,
      hasPassword: true,
    };
  }
  const { password, passwordHash, lobby, combat, combatLog, ...safe } = game;
  return {
    ...safe,
    hasPassword: game.visibilite === 'prive',
    hostName: lobby?.players?.[String(game.hostUserId)]?.username || null,
    started: Boolean(lobby?.started),
  };
}

function getGame(gameId) {
  return games.get(gameId) || null;
}

/** Le salon : les tables publiques encore en jeu, et celles du joueur, même privées. */
function listGames(viewerId) {
  return [...games.values()]
    .filter((g) => g.mode !== 'solo' && (g.visibilite === 'public' || isMember(g.gameId, viewerId)) && !getWorld(g.gameId).fin)
    .map((g) => toPublicGame(g, viewerId));
}

async function joinGame(gameId, userId, password = null, { invited = false } = {}) {
  const game = games.get(gameId);
  if (!game) {
    return { ok: false, error: 'Game not found.' };
  }
  if (!userId) {
    return { ok: false, error: 'userId is required.' };
  }

  const uid = String(userId);
  if (game.playerIds.map(String).includes(uid)) {
    getPlayer(gameId, uid);
    persistSession(gameId, uid);
    ensureLobbyPlayer(game, uid);
    persist(game);
    return { ok: true, game };
  }

  if (game.visibilite === 'prive' && !invited) {
    const pwd = typeof password === 'string' ? password.trim().slice(0, 128) : '';
    if (!pwd || !(await verifyPassword(pwd, game.passwordHash))) {
      return { ok: false, error: 'Invalid password.' };
    }
    if (needsRehash(game.passwordHash)) game.passwordHash = await hashPassword(pwd);
  }

  // Vérifié après le mot de passe : pendant son calcul, d'autres ont pu entrer.
  if (game.playerIds.length >= game.maxPlayers) {
    return { ok: false, error: 'Game is full.' };
  }
  if (game.playerIds.includes(uid)) return { ok: true, game };

  game.playerIds.push(uid);
  getPlayer(gameId, uid);
  persistSession(gameId, uid);
  ensureLobbyPlayer(game, uid);
  // Arrivé en cours de route : il reçoit un personnage libre et jouera à son tour.
  if (game.lobby.started) seatPlayer(game, uid);
  persist(game);

  return { ok: true, game };
}

function isMember(gameId, userId) {
  const game = games.get(gameId);
  if (!game) return false;
  return game.playerIds.map(String).includes(String(userId));
}

function startLobby(gameId, userId) {
  const game = games.get(gameId);
  if (!game) return { ok: false, error: 'Game not found.' };
  if (String(game.hostUserId) !== String(userId)) {
    return { ok: false, error: 'Only the host can start the game.' };
  }

  const lobby = ensureLobby(game);
  if (lobby.started) {
    return {
      ok: true,
      already: true,
      state: toLobbyState(game),
      start: {
        type: 'lobby_start',
        gameId: game.gameId,
        universeId: game.universeId,
        turn: toTurnState(game),
      },
    };
  }

  const minimum = game.mode === 'solo' ? 1 : 2;
  if (game.playerIds.length < minimum) {
    return { ok: false, error: `Need at least ${minimum} players.` };
  }

  const players = game.playerIds.map((id) => ensureLobbyPlayer(game, id));
  if (!players.every((p) => p.ready)) {
    return { ok: false, error: 'All players must be ready.' };
  }

  lobby.started = true;
  game.combatLog = [];
  prepareGame(game);
  initTurns(gameId);

  return {
    ok: true,
    state: toLobbyState(game),
    start: {
      type: 'lobby_start',
      gameId: game.gameId,
      universeId: game.universeId,
      turn: toTurnState(game),
    },
  };
}

/** Santé et position de toute la table, pour le panneau des compagnons. */
function toPartyState(game) {
  return {
    type: 'party_state',
    gameId: game.gameId,
    players: game.playerIds.map((id) => {
      const uid = String(id);
      const lobbyPlayer = game.lobby?.players?.[uid];
      const { playerStats: stats, mort, xp } = getPlayer(game.gameId, uid);
      return {
        id: uid,
        username: lobbyPlayer?.username || uid,
        personnageId: lobbyPlayer?.personnageId || null,
        personnage: get('character', lobbyPlayer?.personnageId)?.name || 'Aventurier',
        classe: lobbyPlayer?.classe || '',
        mort: Boolean(mort),
        xp,
        hp: stats.hp,
        maxHp: stats.max_hp,
        location: stats.location,
        lieu: placeName(stats.location),
      };
    }),
  };
}

/** Remet en jeu une partie sauvegardée, à la place de son état actuel. */
function restoreGame(saved) {
  const game = { ...(games.get(saved.gameId) || {}), ...structuredClone(saved) };
  ensureLobby(game).started = true;
  ensureCombat(game).busy = false;
  games.set(game.gameId, game);
  persist(game);
  return game;
}

function appendCombatLog(gameId, entries) {
  const game = games.get(gameId);
  if (!game || !Array.isArray(entries) || entries.length === 0) return;
  if (!Array.isArray(game.combatLog)) game.combatLog = [];
  game.combatLog.push(...entries);
  if (game.combatLog.length > 80) {
    game.combatLog.splice(0, game.combatLog.length - 80);
  }
  persist(game);
}

module.exports = {
  restoreGame,
  createGame,
  getGame,
  listGames,
  joinGame,
  toPublicGame,
  isMember,
  ensureLobbyPlayer,
  toLobbyState,
  setLobbyReady,
  setLobbyPick,
  addLobbyChat,
  startLobby,
  initTurns,
  canAct,
  setBusy,
  spendPa,
  advanceTurn,
  toTurnState,
  hydrateGames,
  persist,
  appendCombatLog,
  toPartyState,
};