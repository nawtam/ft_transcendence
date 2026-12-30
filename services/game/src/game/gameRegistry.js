const { randomInt } = require('crypto');
const { resetGame, getPlayer, getWorld, persistSession, forgetGame, forgetPlayer, enqueue } = require('./sessionStore');
const { characterId, get, nameOf, placeName, CLASS_LABELS } = require('./content');
const { prepareGame, validatePoints } = require('./setup');
const { claimOwnHero, pickHero, resumeGame } = require('./resume');
const { saveGame, deleteGame } = require('../db/gamesRepo');
const { hashPassword, verifyPassword, needsRehash } = require('../security/passwords');
const { validatePick, cleanText, MAX_CHAT } = require('../security/validate');
const { isHere, expectPlayer } = require('../ws/rooms');

const games = new Map();

/** Réponse à qui veut jouer pendant la pause. */
const PAUSED = 'La partie est en pause : il faut être au moins deux pour continuer.';

const classLabel = (id) => CLASS_LABELS[get('character', id)?.type] || '';

function persist(game) {
  if (!game) return;
  // À la suite des autres écritures de la partie : une fois fermée, elle ne doit pas réapparaître en base.
  enqueue(game.gameId, () => games.get(game.gameId) === game && saveGame(game));
}

const idsOf = (game) => game.playerIds.map(String);

/** La partie en cours d'un compte. Une seule à la fois ; une histoire terminée ne compte plus. */
function activeGameOf(userId) {
  return [...games.values()].find((g) => idsOf(g).includes(String(userId)) && !getWorld(g.gameId).fin) || null;
}

/** Refus prêt à renvoyer si le compte joue déjà ailleurs, sinon null. */
function playingElsewhere(userId, gameId = null) {
  const current = activeGameOf(userId);
  if (!current || current.gameId === gameId) return null;
  return { ok: false, status: 409, error: `Tu es déjà dans « ${current.titre} ». Quitte cette partie avant d’en rejoindre une autre.` };
}

/** Au démarrage : les parties d'avant cette règle pouvaient se partager un même compte. La plus récente le garde. */
function keepOneGameEach() {
  const seen = new Set();
  for (const game of [...games.values()].reverse()) {
    if (getWorld(game.gameId).fin) continue;
    for (const id of idsOf(game)) {
      if (seen.has(id)) leaveGame(game.gameId, id);
      else seen.add(id);
    }
  }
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
    universeId: game.universeId,
    hostUserId: String(game.hostUserId),
    maxPlayers: game.maxPlayers,
    visibilite: game.visibilite,
    started: lobby.started,
    reprise: game.reprise ? { nom: game.reprise.nom, tour: game.reprise.tour, places: game.reprise.places } : null,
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

/**
 * À plusieurs, l'histoire n'avance pas avec un seul joueur à la table. Renvoie null,
 * ou ceux qu'on attend : partis pour de bon (quitte) ou simplement déconnectés.
 */
function pauseOf(game) {
  if (!game?.lobby?.started || game.mode === 'solo' || getWorld(game.gameId).fin) return null;
  const members = idsOf(game);
  const away = members.filter((id) => !isHere(game.gameId, id));
  if (members.length - away.length >= 2) return null;
  const card = (id, quitte) => {
    const seat = game.lobby.players[id];
    return { id, username: seat?.username || id, personnage: nameOf('character', seat?.personnageId) || 'Aventurier', quitte };
  };
  return {
    /** Plus personne d'autre n'est inscrit : son départ ferme la partie. */
    dernier: members.length === 1,
    absents: [...away.map((id) => card(id, false)), ...(game.partis || []).map((id) => card(id, true))],
  };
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
    pause: pauseOf(game),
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
  if (pauseOf(game)) return { ok: false, error: PAUSED };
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

/**
 * Donne la main au premier joueur capable d'agir, en partant d'une place de la table.
 * Les héros tombés et les joueurs absents sont sautés ; repasser par la première
 * place compte pour un tour de jeu. Sans personne pour jouer, rien ne bouge.
 */
function giveTurn(game, from) {
  const { gameId } = game;
  const combat = ensureCombat(game);
  const ids = idsOf(game);
  let laps = 0;
  for (let seat = from; seat < from + ids.length; seat += 1) {
    const index = seat % ids.length;
    if (seat > 0 && index === 0) laps += 1;
    if (getPlayer(gameId, ids[index]).mort || !isHere(gameId, ids[index])) continue;
    combat.turnIndex = index;
    combat.currentTurnUserId = ids[index];
    getWorld(gameId).tour += laps;
    break;
  }
  combat.busy = false;
  combat.paByUser = Object.fromEntries(ids.map((id) => [id, combat.maxPa]));
  persistSession(gameId, combat.currentTurnUserId);
  persist(game);
}

function advanceTurn(gameId) {
  const game = games.get(gameId);
  if (!game) return { ok: false, error: 'Game not found.' };
  if (!game.playerIds.length) return { ok: false, error: 'No players.' };
  giveTurn(game, ensureCombat(game).turnIndex + 1);
  return { ok: true, state: toTurnState(game) };
}

/** Le joueur attendu est parti ou absent : la main passe. Renvoie true si elle a changé. */
function ensureTurn(gameId) {
  const game = games.get(gameId);
  if (!game?.lobby?.started || !game.playerIds.length || getWorld(gameId).fin) return false;
  const combat = ensureCombat(game);
  if (combat.busy) return false;
  const current = String(combat.currentTurnUserId);
  const seated = idsOf(game).includes(current);
  // En pause, le tour attend lui aussi : on reprendra exactement là où on en était.
  if (seated && (isHere(gameId, current) || pauseOf(game))) return false;
  // Après un départ, le joueur suivant occupe déjà la place du partant.
  giveTurn(game, seated ? combat.turnIndex + 1 : combat.turnIndex);
  return String(combat.currentTurnUserId) !== current;
}

function setLobbyReady(gameId, userId, ready) {
  const game = games.get(gameId);
  if (!game) return { ok: false, error: 'Game not found.' };
  if (!game.playerIds.map(String).includes(String(userId))) {
    return { ok: false, error: 'Not a member of this game.' };
  }
  const player = ensureLobbyPlayer(game, userId);
  if (ready && game.reprise && !player.place) return { ok: false, error: 'Choisis d’abord le personnage que tu reprends.' };
  player.ready = Boolean(ready);
  persist(game);
  return { ok: true, state: toLobbyState(game) };
}

function setLobbyPick(gameId, userId, personnageId, points = null, place = null) {
  const game = games.get(gameId);
  if (!game) return { ok: false, error: 'Game not found.' };
  if (!game.playerIds.map(String).includes(String(userId))) {
    return { ok: false, error: 'Not a member of this game.' };
  }

  if (game.lobby?.started) return { ok: false, error: 'La partie a déjà commencé.' };
  if (game.reprise) {
    const taken = pickHero(game, String(userId), place);
    if (!taken.ok) return taken;
    persist(game);
    return { ok: true, state: toLobbyState(game) };
  }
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

/** Les réglages du lobby appartiennent à l'hôte, jusqu'au départ. */
function hostedLobby(gameId, userId) {
  const game = games.get(gameId);
  if (!game) return { ok: false, error: 'Game not found.' };
  if (String(game.hostUserId) !== String(userId)) return { ok: false, error: 'Seul l’hôte règle le lobby.' };
  if (game.lobby?.started) return { ok: false, error: 'La partie a déjà commencé.' };
  return { ok: true, game };
}

/** « prive » : on n'entre que sur invitation, ou avec le mot de passe choisi à la création. */
function setLobbyVisibility(gameId, userId, visibilite) {
  const lobby = hostedLobby(gameId, userId);
  if (!lobby.ok) return lobby;
  if (visibilite !== 'public' && visibilite !== 'prive') return { ok: false, error: 'Visibilité inconnue.' };
  lobby.game.visibilite = visibilite;
  persist(lobby.game);
  return { ok: true, state: toLobbyState(lobby.game) };
}

/** Ferme la porte à un joueur. C'est ensuite quitTable qui le fait sortir. */
function banFromLobby(gameId, userId, target) {
  const lobby = hostedLobby(gameId, userId);
  if (!lobby.ok) return lobby;
  const uid = String(target);
  if (uid === String(userId) || !isMember(gameId, uid)) return { ok: false, error: 'Ce joueur n’est pas dans le lobby.' };
  lobby.game.exclus = [...new Set([...(lobby.game.exclus || []), uid])];
  persist(lobby.game);
  return { ok: true };
}

const isBanned = (game, userId) => Boolean(game.exclus?.includes(String(userId)));

/** L'hôte a changé d'avis : son invitation rouvre la porte. */
function forgive(game, userId) {
  if (!isBanned(game, userId)) return;
  game.exclus = game.exclus.filter((id) => id !== String(userId));
  persist(game);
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
  reprise = null,
} = {}) {
  let passwordHash = null;
  if (visibilite === 'prive') {
    // Sans mot de passe, on n'entre que sur invitation.
    const pwd = typeof password === 'string' ? password.trim() : '';
    if (pwd) passwordHash = await hashPassword(pwd);
  } else {
    visibilite = 'public';
  }
  // Vérifié ici, sans attente avant l'inscription : deux créations simultanées n'en donnent qu'une.
  const elsewhere = playingElsewhere(hostUserId);
  if (elsewhere) return elsewhere;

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
    ...(reprise && { reprise }),
  };

  games.set(gameId, meta);
  resetGame(gameId);
  meta.playerIds.push(String(hostUserId));
  getPlayer(gameId, String(hostUserId));
  persistSession(gameId, String(hostUserId));
  ensureLobbyPlayer(meta, hostUserId);
  if (reprise) claimOwnHero(meta, String(hostUserId));
  expectPlayer(gameId, hostUserId);
  persist(meta);

  return { ok: true, game: meta };
}

function toPublicGame(game, viewerId = null) {
  if (!game) return null;
  // Partie privée vue par quelqu'un qui n'y est pas : juste de quoi la rejoindre.
  if (game.visibilite === 'prive' && !isParticipant(game.gameId, viewerId)) {
    return {
      gameId: game.gameId,
      mode: game.mode,
      maxPlayers: game.maxPlayers,
      visibilite: game.visibilite,
      universeId: game.universeId,
      nbJoueurs: game.playerIds.length,
      hasPassword: Boolean(game.passwordHash),
    };
  }
  const { password, passwordHash, lobby, combat, combatLog, partis, exclus, reprise, ...safe } = game;
  return {
    ...safe,
    hasPassword: game.visibilite === 'prive' && Boolean(passwordHash),
    reprise: Boolean(reprise),
    hostName: lobby?.players?.[String(game.hostUserId)]?.username || null,
    started: Boolean(lobby?.started),
    /** Il l'a quittée en cours de route : sa place l'attend. */
    peutRevenir: Boolean(viewerId && !isMember(game.gameId, viewerId) && isParticipant(game.gameId, viewerId)),
  };
}

function getGame(gameId) {
  return games.get(gameId) || null;
}

/** Les lobbies publics, et les parties du joueur, même privées ou quittées en route. */
function listGames(viewerId) {
  return [...games.values()]
    .filter((g) => g.mode !== 'solo' && !getWorld(g.gameId).fin)
    .filter((g) => isParticipant(g.gameId, viewerId) || (g.visibilite === 'public' && !g.lobby?.started && !isBanned(g, viewerId)))
    .map((g) => toPublicGame(g, viewerId));
}

const BANNED = { ok: false, status: 403, error: 'L’hôte t’a exclu de ce lobby.' };

async function joinGame(gameId, userId, password = null, { invited = false } = {}) {
  const game = games.get(gameId);
  if (!game) {
    return { ok: false, error: 'Game not found.' };
  }
  if (!userId) {
    return { ok: false, error: 'userId is required.' };
  }

  const uid = String(userId);
  if (isMember(gameId, uid)) return { ok: true, game };
  const elsewhere = playingElsewhere(uid);
  if (elsewhere) return elsewhere;
  if (game.lobby?.started) return comeBack(game, uid);
  if (isBanned(game, uid)) return BANNED;

  // Une sauvegarde reprise reste ouverte à ceux qui y jouaient.
  const expected = invited || Boolean(game.reprise?.places.some((p) => p.id === uid));
  if (game.visibilite === 'prive' && !expected) {
    if (!game.passwordHash) return { ok: false, status: 403, error: 'Cette partie est sur invitation.' };
    const pwd = typeof password === 'string' ? password.trim().slice(0, 128) : '';
    if (!pwd || !(await verifyPassword(pwd, game.passwordHash))) {
      return { ok: false, error: 'Invalid password.' };
    }
    if (needsRehash(game.passwordHash)) game.passwordHash = await hashPassword(pwd);
  }

  // Tout est revérifié : pendant le calcul du mot de passe, la table a pu se remplir, partir ou fermer.
  if (games.get(gameId) !== game) return { ok: false, error: 'Game not found.' };
  if (isMember(gameId, uid)) return { ok: true, game };
  const meanwhile = playingElsewhere(uid);
  if (meanwhile) return meanwhile;
  if (game.lobby?.started) return comeBack(game, uid);
  if (isBanned(game, uid)) return BANNED;
  if (game.playerIds.length >= game.maxPlayers) {
    return { ok: false, error: 'Game is full.' };
  }

  game.playerIds.push(uid);
  getPlayer(gameId, uid);
  persistSession(gameId, uid);
  ensureLobbyPlayer(game, uid);
  if (game.reprise) claimOwnHero(game, uid);
  expectPlayer(gameId, uid);
  persist(game);

  return { ok: true, game };
}

/** Partie commencée : seuls ceux qui y jouaient peuvent revenir, là où ils en étaient. */
function comeBack(game, uid) {
  const { gameId } = game;
  if (getWorld(gameId).fin) return { ok: false, error: 'Cette histoire est terminée.' };
  if (!isParticipant(gameId, uid)) return { ok: false, error: 'Cette partie a commencé : seuls ses joueurs peuvent y revenir.' };
  game.partis = game.partis.filter((id) => id !== uid);
  game.playerIds.push(uid);
  getPlayer(gameId, uid).absent = false;
  ensureCombat(game).paByUser[uid] = game.combat.maxPa;
  expectPlayer(gameId, uid);
  persistSession(gameId, uid);
  persist(game);
  return { ok: true, game };
}

/**
 * Sort vraiment un joueur de la partie.
 * Au lobby, sa place est libérée. En jeu, son héros l'attend tant qu'il reste quelqu'un.
 * Le départ du dernier ferme la partie.
 */
function leaveGame(gameId, userId) {
  const game = games.get(gameId);
  const uid = String(userId);
  if (!game || !isMember(gameId, uid)) return { ok: false, status: 404, error: 'Not a member of this game.' };

  if (game.playerIds.length === 1) {
    if (game.combat?.busy) return { ok: false, status: 409, error: 'Attends la fin de l’action en cours.' };
    games.delete(gameId);
    forgetGame(gameId);
    enqueue(gameId, () => deleteGame(gameId));
    return { ok: true, closed: true, game };
  }

  const seat = idsOf(game).indexOf(uid);
  game.playerIds = idsOf(game).filter((id) => id !== uid);
  if (String(game.hostUserId) === uid) game.hostUserId = game.playerIds[0];
  if (game.lobby?.started) {
    game.partis = [...new Set([...(game.partis || []), uid])];
    getPlayer(gameId, uid).absent = true;
    persistSession(gameId, uid);
    // Les places suivantes reculent d'un cran : le tour en cours ne doit pas changer de main.
    const combat = ensureCombat(game);
    if (seat < combat.turnIndex) combat.turnIndex -= 1;
    ensureTurn(gameId);
  } else {
    delete game.lobby?.players?.[uid];
    forgetPlayer(gameId, uid);
  }
  persist(game);
  return { ok: true, closed: false, game };
}

function isMember(gameId, userId) {
  const game = games.get(gameId);
  if (!game) return false;
  return game.playerIds.map(String).includes(String(userId));
}

/** Présent à la table, ou parti en cours de route. */
function isParticipant(gameId, userId) {
  return isMember(gameId, userId) || Boolean(games.get(gameId)?.partis?.includes(String(userId)));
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

  if (game.reprise && !players.every((p) => p.place)) {
    return { ok: false, error: 'Chaque joueur doit choisir un personnage.' };
  }

  lobby.started = true;
  if (game.reprise) {
    resumeGame(game);
    ensureTurn(gameId);
    persist(game);
  } else {
    game.combatLog = [];
    prepareGame(game);
    initTurns(gameId);
  }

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
  setLobbyVisibility,
  banFromLobby,
  isBanned,
  forgive,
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
  activeGameOf,
  playingElsewhere,
  keepOneGameEach,
  leaveGame,
  ensureTurn,
  pauseOf,
  PAUSED,
  isParticipant,
};