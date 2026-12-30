/**
 * État d'une partie en cours : un monde partagé par la table, et un état par joueur.
 *
 * Tout est enregistré en base après chaque action (game_worlds, game_players),
 * et ces deux objets suffisent à fabriquer une sauvegarde.
 */
const { WORLD, RULES, STATS, START_PLACE, OBJECTIVE_ID, get, findEntities } = require('./content');
const { saveWorld, savePlayer, deletePlayers, deletePlayer, deleteWorld } = require('../db/sessionRepo');

const DEFAULT_USER_ID = 'dev-user';
const DEFAULT_GAME_ID = 'solo-dev';

/** Version de la forme de l'état. À augmenter avec une étape dans upgradeWorld/upgradePlayer. */
const STATE_FORMAT = 2;

const BASE_WEAPON = { id: 'epee', name: RULES.joueur?.arme_de_base?.name || 'Épée', type: 'arme' };
const DEFAULT_STAT = 4;

const toItem = (id) => ({ id, name: get('item', id).name, type: get('item', id).type });

/** Objets posés au sol au départ : ceux que personne ne vend, ne garde ni ne cache. */
function groundItems(placeId) {
  const held = new Set([
    ...Object.values(WORLD.npcs).flatMap((n) => [...n.sells, ...n.loot]),
    ...Object.values(WORLD.objects).flatMap((o) => o.interactions.flatMap((i) => i.loot_table.map((l) => l.item))),
  ]);
  return Object.entries(WORLD.items)
    .filter(([id, item]) => item.place?.place === placeId && !item.monster && !held.has(id))
    .map(([id]) => toItem(id));
}

/** Monstres d'un lieu, selon leur probabilité ; une meute compte une bête de plus à partir de trois joueurs. */
function spawnEnemies(placeId, players) {
  const enemies = [];
  for (const [id, monster] of Object.entries(WORLD.monsters)) {
    for (const spot of monster.place.filter((p) => p.place === placeId)) {
      if (Math.random() >= spot.probability) continue;
      const pack = monster.behavior === 'chasse_en_groupe' && players >= (RULES.combat?.meute_a_partir_de_joueurs ?? 99);
      for (let i = 0; i < (pack ? 2 : 1); i += 1) {
        enemies.push({ id, name: monster.name, hp: monster.stats.hp, max_hp: monster.stats.hp });
      }
    }
  }
  return enemies;
}

function createRooms(players = 1) {
  return Object.fromEntries(Object.keys(WORLD.places).map((id) => [id, { room_items: groundItems(id), room_enemies: spawnEnemies(id, players) }]));
}

function createWorld(players = 1) {
  return {
    format: STATE_FORMAT,
    univers: WORLD.slug,
    rooms: createRooms(players),
    flags: [],
    quests: {},
    npcs: {},
    objects: {},
    objectif: { id: OBJECTIVE_ID, etapes: [] },
    tour: 1,
    secondes: 0,
    fin: null,
    recentEvents: [],
  };
}

function createPlayer() {
  const hp = RULES.joueur?.pv || 100;
  return {
    format: STATE_FORMAT,
    username: '',
    personnageId: null,
    messagesHistory: [],
    attente: null,
    effets: {},
    capaciteTour: 0,
    distille: false,
    mort: null,
    /** Le joueur a quitté la partie : son héros l'attend, sans peser sur la suite. */
    absent: false,
    xp: 0,
    playerStats: {
      hp,
      max_hp: hp,
      location: START_PLACE,
      inventory: [{ ...BASE_WEAPON }],
      ...Object.fromEntries(STATS.map((s) => [s, DEFAULT_STAT])),
    },
  };
}

// --- Anciens formats ---------------------------------------------------------
// Format 1 : état de la version précédente, sans numéro. Objets sans identifiant,
// pas de quêtes, lieux du donjon de test possibles.

function upgradeItem(item) {
  if (item?.id) return item;
  const found = findEntities(item?.name || '', { kinds: ['item'] })[0];
  if (found) return toItem(found.id);
  return /^[ée]p[ée]e$/i.test(item?.name || '') ? { ...BASE_WEAPON } : null;
}

function upgradeWorld(state) {
  if (state?.format >= STATE_FORMAT) return state;
  const world = createWorld();
  for (const [id, room] of Object.entries(world.rooms)) {
    const old = state?.rooms?.[id];
    if (!old) continue;
    // Un monstre déjà vaincu dans l'ancienne partie ne revient pas.
    room.room_enemies = room.room_enemies.filter((e) => (old.room_enemies || []).some((o) => o.name === e.name) || e.id === 'dragon');
  }
  // Les anciens souvenirs contenaient la phrase brute des joueurs (voir describeFact).
  world.recentEvents = (state?.recentEvents || []).filter((e) => !String(e?.fact).includes(' — '));
  return world;
}

function upgradePlayer(state) {
  if (state?.format >= STATE_FORMAT) return state;
  const player = createPlayer();
  const old = state?.playerStats || {};
  player.messagesHistory = Array.isArray(state?.messagesHistory) ? state.messagesHistory : [];
  if (get('place', old.location)) player.playerStats.location = old.location;
  if (Number.isFinite(old.hp)) player.playerStats.hp = Math.max(0, Math.min(player.playerStats.max_hp, old.hp));
  // Dans l'ancienne version, un joueur à 0 PV restait en jeu : il repart avec un souffle de vie.
  if (player.playerStats.hp === 0) player.playerStats.hp = 1;
  const items = (old.inventory || []).map(upgradeItem).filter(Boolean);
  if (items.length) player.playerStats.inventory = items;
  return player;
}

// --- Mémoire et base ----------------------------------------------------------

const worlds = new Map();
const players = new Map();
const playerKey = (gameId, userId) => `${gameId}:${userId}`;

// Les écritures d'une partie se suivent une par une : envoyées en même temps,
// elles pouvaient arriver dans le désordre et laisser en base un état dépassé.
const writes = new Map();
function write(gameId, task) {
  const next = (writes.get(gameId) || Promise.resolve()).then(task).catch((err) => console.error('save session', gameId, err.message));
  writes.set(gameId, next);
  next.then(() => { if (writes.get(gameId) === next) writes.delete(gameId); });
  return next;
}

/** Attend que tout soit écrit (arrêt du service, tests). */
const flush = () => Promise.all([...writes.values()]);

function persistWorld(gameId) {
  write(gameId, () => worlds.has(gameId) && saveWorld(gameId, worlds.get(gameId)));
}

function persistPlayer(gameId, userId) {
  const key = playerKey(gameId, userId);
  write(gameId, () => players.has(key) && savePlayer(gameId, userId, players.get(key)));
}

function persistSession(gameId, userId) {
  persistWorld(gameId);
  persistPlayer(gameId, userId);
}

function persistAll(gameId) {
  persistWorld(gameId);
  for (const { userId } of getParty(gameId)) persistPlayer(gameId, userId);
}

function hydrateSessions({ worlds: worldRows, players: playerRows }) {
  worlds.clear();
  players.clear();
  for (const row of worldRows) worlds.set(row.gameId, upgradeWorld(row.state));
  for (const row of playerRows) players.set(playerKey(row.gameId, row.userId), upgradePlayer(row.state));
}

function getWorld(gameId = DEFAULT_GAME_ID) {
  if (!worlds.has(gameId)) worlds.set(gameId, createWorld());
  return worlds.get(gameId);
}

function getPlayer(gameId = DEFAULT_GAME_ID, userId = DEFAULT_USER_ID) {
  const key = playerKey(gameId, userId);
  if (!players.has(key)) players.set(key, createPlayer());
  return players.get(key);
}

/** Tous les joueurs de la table : [{ userId, player }]. */
function getParty(gameId) {
  const prefix = `${gameId}:`;
  return [...players.entries()].filter(([key]) => key.startsWith(prefix)).map(([key, player]) => ({ userId: key.slice(prefix.length), player }));
}

/** Ceux qui jouent encore : un joueur parti garde son état, mais ne compte plus. */
const getActiveParty = (gameId) => getParty(gameId).filter((m) => !m.player.absent);

/** Tout ce dont une action a besoin. Les objets sont les vrais, pas des copies. */
function getSession(gameId = DEFAULT_GAME_ID, userId = DEFAULT_USER_ID) {
  const world = getWorld(gameId);
  const player = getPlayer(gameId, userId);
  const place = player.playerStats.location;
  world.rooms[place] ??= { room_items: groundItems(place), room_enemies: [] };
  return {
    gameId,
    userId: String(userId),
    world,
    player,
    stats: player.playerStats,
    place,
    room: world.rooms[place],
    party: getActiveParty(gameId),
    /** Compagnons vivants présents au même endroit. */
    allies: getActiveParty(gameId).filter((m) => m.userId !== String(userId) && !m.player.mort && m.player.playerStats.location === place),
  };
}

/** Copie complète de l'état, pour une sauvegarde. */
function exportState(gameId) {
  return structuredClone({ world: getWorld(gameId), players: Object.fromEntries(getParty(gameId).map((m) => [m.userId, m.player])) });
}

function forgetPlayers(gameId) {
  for (const key of [...players.keys()]) if (key.startsWith(`${gameId}:`)) players.delete(key);
  write(gameId, () => deletePlayers(gameId));
}

/** Un joueur quitte le lobby avant le départ : il n'a encore rien vécu. */
function forgetPlayer(gameId, userId) {
  players.delete(playerKey(gameId, userId));
  write(gameId, () => deletePlayer(gameId, userId));
}

/** Partie fermée : il n'en reste rien ici. Les sauvegardes, elles, ont leur propre table. */
function forgetGame(gameId) {
  worlds.delete(gameId);
  forgetPlayers(gameId);
  write(gameId, () => deleteWorld(gameId));
}

/** Remplace l'état d'une partie par celui d'une sauvegarde, quel que soit son format. */
function importState(gameId, { world, players: saved }) {
  forgetPlayers(gameId);
  worlds.set(gameId, upgradeWorld(structuredClone(world)));
  for (const [userId, state] of Object.entries(saved || {})) players.set(playerKey(gameId, userId), upgradePlayer(structuredClone(state)));
  persistAll(gameId);
}

function resetSession(gameId = DEFAULT_GAME_ID, userId = DEFAULT_USER_ID) {
  worlds.set(gameId, createWorld());
  players.set(playerKey(gameId, userId), createPlayer());
  persistSession(gameId, userId);
}

function resetGame(gameId = DEFAULT_GAME_ID, count = 1) {
  worlds.set(gameId, createWorld(count));
  forgetPlayers(gameId);
  persistWorld(gameId);
}

module.exports = {
  STATE_FORMAT, BASE_WEAPON, DEFAULT_USER_ID, DEFAULT_GAME_ID,
  toItem, getSession, getWorld, getPlayer, getParty, getActiveParty, resetSession, resetGame, forgetPlayer, forgetGame, enqueue: write,
  persistSession, persistAll, hydrateSessions, flush, exportState, importState, upgradeWorld, upgradePlayer,
};
