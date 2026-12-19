const fs = require('fs');
const path = require('path');

const DEFAULT_UNIVERSE_DIR = path.resolve(
  __dirname,
  '../../../../database/content/universe/medieval'
);
const UNIVERSE_DIR = process.env.UNIVERSE_DIR || DEFAULT_UNIVERSE_DIR;

function readJsonFile(filePath) {
  const raw = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(raw);
}

function loadFolderJson(folderPath) {
  if (!fs.existsSync(folderPath)) {
    return {};
  }
  const files = fs.readdirSync(folderPath);
  const result = {};
  let i = 0;

  while (i < files.length) {
    const file = files[i];
    if (file.endsWith('.json')) {
      const id = path.basename(file, '.json');
      result[id] = readJsonFile(path.join(folderPath, file));
    }
    i += 1;
  }
  return result;
}

function buildRooms(places) {
  const rooms = {};
  const ids = Object.keys(places);
  let i = 0;

  while (i < ids.length) {
    const id = ids[i];
    const place = places[id];
    const connections = Array.isArray(place.connections) ? place.connections : [];
    const exits = [];
    let j = 0;

    while (j < connections.length) {
      if (connections[j].place) {
        exits.push(connections[j].place);
      }
      j += 1;
    }

    rooms[id] = {
      id,
      name: place.name || id,
      description: place.description || '',
      type: place.type || '',
      danger_level: place.danger_level || 0,
      ambiance: place.ambiance || '',
      discovery_text: place.discovery_text || '',
      access_condition: place.access_condition || '',
      asset: place.asset || '',
      sous_zone: Array.isArray(place.sous_zone) ? place.sous_zone : [],
      available_exits: exits,
      room_items: [],
      room_enemies: [],
    };
    i += 1;
  }
  return rooms;
}

function loadWorld(universeDir = UNIVERSE_DIR) {
  const universePath = path.join(universeDir, 'universe.json');
  const mapsPath = path.join(universeDir, 'maps', 'maps.json');

  const universe = fs.existsSync(universePath) ? readJsonFile(universePath) : {};
  const maps = fs.existsSync(mapsPath) ? readJsonFile(mapsPath) : {};
  const places = loadFolderJson(path.join(universeDir, 'places'));
  const npcs = loadFolderJson(path.join(universeDir, 'npcs'));
  const items = loadFolderJson(path.join(universeDir, 'items'));
  const monsters = loadFolderJson(path.join(universeDir, 'monsters'));
  const objects = loadFolderJson(path.join(universeDir, 'objects'));
  const quests = loadFolderJson(path.join(universeDir, 'quests'));
  const events = loadFolderJson(path.join(universeDir, 'events'));
  const characters = loadFolderJson(path.join(universeDir, 'characters'));
  const rooms = buildRooms(places);

  return {
    universe,
    maps,
    places,
    npcs,
    items,
    monsters,
    objects,
    quests,
    events,
    characters,
    rooms,
  };
}

const WORLD = loadWorld();
const ROOMS = WORLD.rooms;

function getRoom(roomId) {
  return ROOMS[roomId] || null;
}

module.exports = {
  WORLD,
  ROOMS,
  getRoom,
  loadWorld,
};