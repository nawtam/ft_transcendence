/** Où l'on peut aller, par où, et ce qui barre la route. */
const { get, placeName, exitsOf } = require('./content');
const { evaluate } = require('./conditions');
const { tokenize, similarity } = require('./text');

const DANGEROUS = 5;

const alternatives = (place) => String(place.access_condition || '').split('||').map((c) => c.trim()).filter(Boolean);
const secretZones = (place) => place.sous_zone.filter((z) => z.type === 'passage-secret');

/**
 * Peut-on passer de « from » à « to », deux lieux voisins ?
 * { open, secret, reason } ; secret = passage fermé que le joueur n'est pas censé connaître.
 */
function passage(session, from, to) {
  const [origin, target] = [get('place', from), get('place', to)];
  if (!origin || !target || !exitsOf(from).some((c) => c.place === to)) return { open: false, reason: 'Aucun chemin direct.' };

  // Un passage secret a sa propre condition, dans les deux sens.
  const zone = secretZones(origin).find((z) => alternatives(target).includes(z.acces_condition))
    || secretZones(target).find((z) => alternatives(origin).includes(z.acces_condition));
  if (zone) {
    return evaluate(zone.acces_condition, session)
      ? { open: true }
      : { open: false, secret: true, reason: 'Le rideau d’eau de la cascade est infranchissable : derrière, la roche reste close.' };
  }

  const crossing = `${from.replace(/-/g, '_')}_traversee`;
  if (alternatives(target).includes(crossing)) {
    if (evaluate(crossing, { ...session, place: from, room: session.world.rooms[from] })) return { open: true };
    const names = [...new Set(session.world.rooms[from].room_enemies.map((e) => e.name))];
    return { open: false, guarded: true, reason: `La suite de la route est barrée : ${names.join(' et ')}. Il faut combattre, ou passer sans être vu.` };
  }

  // Porte gardée (le château) : on arrive devant, c'est l'intérieur qui reste fermé.
  if (!target.access_condition || target.sous_zone.some((z) => z.acces_condition === target.access_condition)) return { open: true };
  return evaluate(target.access_condition, session) ? { open: true } : { open: false, reason: `${target.name} reste hors d’atteinte pour l’instant.` };
}

/** L'intérieur d'un lieu gardé est-il ouvert au joueur présent ? */
function isInside(session) {
  return evaluate(get('place', session.place)?.access_condition && session.place !== 'antre-dragon' ? get('place', session.place).access_condition : '', session);
}

/** Sorties visibles : un passage secret encore fermé n'est pas montré. */
function exits(session) {
  return exitsOf(session.place)
    .map((c) => ({ id: c.place, name: placeName(c.place), description: c.description, ...passage(session, session.place, c.place) }))
    .filter((e) => !e.secret);
}

/** Chemin le plus court, en évitant si possible les lieux dangereux. Renvoie [] s'il n'y en a pas. */
function route(session, from, to) {
  const costs = new Map([[from, 0]]);
  const previous = new Map();
  const queue = [from];
  while (queue.length) {
    queue.sort((a, b) => costs.get(a) - costs.get(b));
    const here = queue.shift();
    if (here === to) break;
    for (const { place } of exitsOf(here)) {
      const way = passage(session, here, place);
      if (!way.open && !way.guarded) continue;
      const cost = costs.get(here) + 1 + (place !== to && get('place', place).danger_level >= DANGEROUS ? 10 : 0);
      if (cost < (costs.get(place) ?? Infinity)) {
        costs.set(place, cost);
        previous.set(place, here);
        if (!queue.includes(place)) queue.push(place);
      }
    }
  }
  if (!previous.has(to)) return [];
  const path = [to];
  while (path[0] !== from) path.unshift(previous.get(path[0]));
  return path.slice(1);
}

/** Recoin du lieu nommé dans le texte (« le puits », « l'armurerie »...). */
function findZone(placeId, text) {
  const words = tokenize(text);
  return (get('place', placeId)?.sous_zone || []).find((zone) =>
    tokenize(zone.name).some((w) => w.length > 4 && !['lancelion', 'fleurs', 'sombres', 'maitre'].includes(w) && words.some((x) => similarity(x, w) >= 0.9)));
}

/** Destination d'un passage secret évoqué depuis ce lieu (« derrière la cascade »). */
function secretDestination(placeId, text) {
  const place = get('place', placeId);
  const zone = secretZones(place || { sous_zone: [] })[0];
  if (!zone || !/\b(cascade|passage|faille)\b/.test(tokenize(text).join(' '))) return null;
  return exitsOf(placeId).map((c) => c.place).find((id) => alternatives(get('place', id)).includes(zone.acces_condition)) || null;
}

module.exports = { passage, isInside, exits, route, findZone, secretDestination, DANGEROUS };
