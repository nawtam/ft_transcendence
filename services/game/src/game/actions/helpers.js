/** Petites briques communes aux actions. */
const { get, nameOf, placeName } = require('../content');
const { toItem } = require('../sessionStore');

/** Refus : toujours une raison, et si possible des pistes. Ne coûte rien. */
const refuse = (action, error, suggestions = [], extra = {}) => ({ success: false, action, error, suggestions: suggestions.slice(0, 4), ...extra });

const ask = (question, suggestions = []) => ({ type: 'clarification', text: question, suggestions: suggestions.slice(0, 4) });

const has = (player, itemId) => player.playerStats.inventory.some((i) => i.id === itemId);

function addItem(player, itemId) {
  const item = toItem(itemId);
  player.playerStats.inventory.push(item);
  return item;
}

function removeItem(player, itemId) {
  const { inventory } = player.playerStats;
  const index = inventory.findIndex((i) => i.id === itemId);
  return index === -1 ? null : inventory.splice(index, 1)[0];
}

/** « de le lac » → « du lac » : les noms des fiches commencent souvent par un article ou un nom commun. */
const LE = /^(lac|pont|coffre|puits|sentier|comptoir|lingot|bouquet|venin|roi|pillard|loup|château|chateau)/i;
const VOWEL = /^[aeéèêiouyhâîôû]/i;
function the(name) {
  if (/^(la|le|les)\s|^l['’]/i.test(name)) return name[0].toLowerCase() + name.slice(1);
  if (/^(ruines)/i.test(name)) return `les ${name}`;
  if (/^(Barnabé|Clara|Garrick|Malakor|Balerion|Excalibur|Sire|Dame|Morvan|Brianne)/.test(name)) return name;
  if (VOWEL.test(name)) return `l’${name}`;
  return LE.test(name) ? `le ${name}` : `la ${name}`;
}
const to = (name) => {
  const full = the(name);
  return full.startsWith('le ') ? `au ${full.slice(3)}` : full.startsWith('les ') ? `aux ${full.slice(4)}` : `à ${full}`;
};
const of = (name) => {
  const full = the(name);
  if (full.startsWith('le ')) return `du ${full.slice(3)}`;
  if (full.startsWith('les ')) return `des ${full.slice(4)}`;
  return /^[aeiouyéèêâîôûh]/i.test(full) ? `d’${full}` : `de ${full}`;
};

/** Même chose en début de phrase. */
const The = (name) => the(name).replace(/^./, (c) => c.toUpperCase());

const goTo = (placeId) => `Je vais ${to(placeName(placeId))}`;
const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} et ${names.at(-1)}`);

/** Réplique de la base, avec ses gestes entre astérisques rendus lisibles. */
function speech(line) {
  const gesture = /^\*([^*]+)\*\s*/.exec(line);
  const words = gesture ? line.slice(gesture[0].length) : line;
  return [gesture && gesture[1].trim(), words && `« ${words.trim()} »`].filter(Boolean).join(' ');
}

const placeOfNpc = (npcId) => get('npc', npcId).place.place;

module.exports = { refuse, ask, has, addItem, removeItem, the, The, to, of, goTo, list, speech, placeOfNpc, nameOf };
