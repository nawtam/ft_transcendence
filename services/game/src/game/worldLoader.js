/** Lit tout le contenu d'un univers (database/content/universe/<univers>). */
const fs = require('fs');
const path = require('path');

const DEFAULT_UNIVERSE_DIR = path.resolve(__dirname, '../../../../database/content/universe/medieval');

function readJson(file) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
}

function readFolder(folder) {
  if (!fs.existsSync(folder)) return {};
  return Object.fromEntries(
    fs.readdirSync(folder)
      .filter((name) => name.endsWith('.json'))
      .map((name) => [path.basename(name, '.json'), readJson(path.join(folder, name))]),
  );
}

/** Les fichiers 80 et 90 sont réservés au maître du jeu : jamais cités aux joueurs. */
function readLore(folder) {
  if (!fs.existsSync(folder)) return [];
  const sections = [];
  for (const name of fs.readdirSync(folder).filter((n) => n.endsWith('.md')).sort()) {
    if (Number.parseInt(name, 10) >= 80) continue;
    const blocks = fs.readFileSync(path.join(folder, name), 'utf8').split(/^#+\s+/m).filter((b) => b.trim());
    for (const block of blocks) {
      const [title, ...rest] = block.split(/\r?\n/);
      const text = rest.join(' ').replace(/\*\*|^- | - /g, ' ').replace(/\s+/g, ' ').trim();
      if (text) sections.push({ title: title.trim(), text });
    }
  }
  return sections;
}

function loadWorld(universeDir = process.env.UNIVERSE_DIR || DEFAULT_UNIVERSE_DIR) {
  const folder = (name) => readFolder(path.join(universeDir, name));
  return {
    slug: path.basename(universeDir),
    universe: readJson(path.join(universeDir, 'universe.json')),
    map: readJson(path.join(universeDir, 'maps', 'maps.json')).map || [],
    places: folder('places'),
    npcs: folder('npcs'),
    items: folder('items'),
    monsters: folder('monsters'),
    objects: folder('objects'),
    quests: folder('quests'),
    events: folder('events'),
    characters: folder('characters'),
    objectives: folder(path.join('objectifs', 'coop')),
    rules: readJson(path.join(universeDir, 'regles.json')),
    lore: readLore(path.join(universeDir, 'lore')),
  };
}

module.exports = { loadWorld };
