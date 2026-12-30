/**
 * Contenu de l'univers et recherche d'une fiche à partir de mots libres.
 *
 * Tout vient de database/content : aucun nom de lieu, de personnage ou d'objet
 * n'est écrit dans le code du jeu.
 */
const { loadWorld } = require('./worldLoader');
const { tokenize, significant, similarity } = require('./text');

const WORLD = loadWorld();
const RULES = WORLD.rules;

const KINDS = { place: 'places', npc: 'npcs', item: 'items', monster: 'monsters', object: 'objects', character: 'characters' };
const STATS = ['force', 'agilite', 'intelligence', 'charisme'];
const CLASS_LABELS = { guerrier: 'Chevalier', voleur: 'Voleuse', mage: 'Mage', clerc: 'Prêtresse' };

const get = (kind, id) => {
  const table = WORLD[KINDS[kind]];
  return table && Object.hasOwn(table, id) ? table[id] : null;
};
const nameOf = (kind, id) => get(kind, id)?.name || String(id || '');
const placeName = (id) => nameOf('place', id);

const START_PLACE = Object.values(WORLD.characters).map((c) => c.spawn_place?.place).find((p) => WORLD.places[p])
  || Object.keys(WORLD.places)[0];
const OBJECTIVE_ID = WORLD.universe.game_modes?.coop?.pool?.[0]?.objectif || Object.keys(WORLD.objectives)[0];
const OBJECTIVE = WORLD.objectives[OBJECTIVE_ID];

const exitsOf = (placeId) => (get('place', placeId)?.connections || []).filter((c) => WORLD.places[c.place]);
const npcsAt = (placeId) => Object.keys(WORLD.npcs).filter((id) => WORLD.npcs[id].place.place === placeId);
const objectsAt = (placeId) => Object.keys(WORLD.objects).filter((id) => WORLD.objects[id].locations.some((l) => l.place === placeId));

// --- Index des noms ---------------------------------------------------------

const ENTRIES = [];
for (const [kind, table] of Object.entries(KINDS)) {
  for (const [id, sheet] of Object.entries(WORLD[table])) {
    for (const label of [sheet.name, id, ...(RULES.synonymes?.[table]?.[id] || [])]) {
      const words = significant(label);
      if (words.length) ENTRIES.push({ kind, id, words });
    }
  }
}
// Un mot partagé par beaucoup de fiches (« Lancélion ») ne désigne personne en particulier.
const owners = new Map();
for (const { kind, id, words } of ENTRIES) {
  for (const word of words) owners.set(word, (owners.get(word) || new Set()).add(`${kind}:${id}`));
}
const weight = (word) => 1 / owners.get(word).size;

/**
 * Fiches citées dans un texte, de la plus sûre à la moins sûre :
 * [{ kind, id, score (0 à 1), at: position du mot }].
 */
function findEntities(text, { kinds = Object.keys(KINDS) } = {}) {
  const words = tokenize(text);
  const best = new Map();
  for (const entry of ENTRIES) {
    if (!kinds.includes(entry.kind)) continue;
    let got = 0;
    let total = 0;
    let distinctive = false;
    let at = words.length;
    const alone = entry.words.length === 1;
    for (const wanted of entry.words) {
      const w = weight(wanted);
      total += w;
      let found = 0;
      words.forEach((word, i) => {
        const s = similarity(word, wanted);
        if (s > found) { found = s; if (w >= 0.3 || alone) at = Math.min(at, i); }
      });
      got += found * w;
      if (found && (w >= 0.3 || alone)) distinctive = true;
    }
    const score = got / total;
    if (!distinctive || score < 0.6) continue;
    const key = `${entry.kind}:${entry.id}`;
    const known = best.get(key);
    // À égalité, le nom le plus long l'emporte : « dame du lac » avant « lac ».
    const rank = score * entry.words.length ** 0.25;
    best.set(key, {
      kind: entry.kind,
      id: entry.id,
      score: Math.max(score, known?.score || 0),
      rank: Math.max(rank, known?.rank || 0),
      at: Math.min(at, known?.at ?? at),
    });
  }
  return [...best.values()].sort((a, b) => b.rank - a.rank);
}

/** Personnage choisi au salon : accepte aussi les anciens identifiants du site. */
function characterId(value) {
  if (get('character', value)) return value;
  const found = value ? findEntities(String(value).replace(/-/g, ' '), { kinds: ['character'] })[0] : null;
  return found ? found.id : null;
}

/** Passage du lore public qui parle le mieux d'un sujet. */
function searchLore(text) {
  const words = significant(text).filter((w) => w.length > 3);
  let best = null;
  for (const section of WORLD.lore) {
    const body = significant(`${section.title} ${section.title} ${section.text}`);
    const score = words.reduce((n, w) => n + (body.some((b) => similarity(b, w) >= 0.9) ? 1 : 0), 0);
    if (score && (!best || score > best.score)) best = { ...section, score };
  }
  return best;
}

/** Fiches publiques des personnages, pour le salon et l'écran de nouvelle partie. */
function publicCharacters() {
  return Object.entries(WORLD.characters).map(([id, c]) => ({
    id,
    nom: c.name,
    classe: CLASS_LABELS[c.type] || c.type,
    description: c.description,
    histoire: c.lore_background,
    stats: c.base_stats,
    statMax: c.stat_max || 10,
    capacite: { nom: c.special_ability.name, description: c.special_ability.description, delai: c.special_ability.cooldown },
    asset: c.asset,
  }));
}

module.exports = {
  WORLD, RULES, OBJECTIVE, OBJECTIVE_ID, START_PLACE, STATS, CLASS_LABELS,
  get, nameOf, placeName, exitsOf, npcsAt, objectsAt,
  findEntities, characterId, searchLore, publicCharacters,
};
