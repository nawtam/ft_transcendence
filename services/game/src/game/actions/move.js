const { WORLD, get, placeName } = require('../content');
const { getSession } = require('../sessionStore');
const { passage, isInside, exits, route } = require('../geography');
const { enemyHit, kill } = require('../combat');
const { refuse, ask, goTo, to, the, The, of, list } = require('./helpers');
const { guards } = require('./social');

const otherWays = (session, except) => exits(session).filter((e) => e.open && e.id !== except).map((e) => goTo(e.id));

/** Événement « Profanation des Eaux Sacrées » : sans seconde chance, comme l'écrit la base. */
function drown(session) {
  const event = WORLD.events['profanation-lac'];
  kill(session, { userId: session.userId, player: session.player }, 'Englouti par les eaux sacrées du Lac de Lancélion');
  return {
    success: true,
    action: 'deplacement',
    evenement: { id: 'profanation-lac', nom: event.name },
    player_defeated: true,
    text: 'Vous posez le pied dans les flots. Le froid vous prend aux chevilles, puis au cœur : les eaux sacrées se referment sur vous sans un remous. Au loin, la Dame du Lac détourne le visage.',
  };
}

/** Un ennemi déjà au contact frappe celui qui lui tourne le dos. */
function partingBlow(session) {
  const enemy = session.room.room_enemies.find((e) => e.engage);
  if (!enemy) return null;
  const hit = enemyHit(session, enemy, get('monster', enemy.id).stats.attack);
  return { ...hit, name: enemy.name };
}

/** Un pas d'un lieu à son voisin. */
function step(session, next) {
  const { player, world, place } = session;
  const hidden = Boolean(player.effets.discretion);
  const blow = hidden ? null : partingBlow(session);
  if (player.mort) return { blow };
  const barred = get('place', next).access_condition.includes(`${place.replace(/-/g, '_')}_traversee`);
  if (barred && session.room.room_enemies.length === 0 && !world.flags.includes(`traverse:${place}`)) world.flags.push(`traverse:${place}`);
  if (barred && hidden) player.effets.discretion = false;
  player.playerStats.location = next;
  player.surLaBarque = false;
  player.vus ??= [];
  const first = !player.vus.includes(next);
  if (first) player.vus.push(next);
  if (!world.flags.includes(`visite:${next}`)) world.flags.push(`visite:${next}`);
  return { blow, first };
}

function move(session, intention, { availablePa = Infinity }) {
  if (intention.nage) return drown(session);

  const target = intention.cible?.id;
  if (!target || !get('place', target)) {
    const reason = intention.inconnu ? 'Ce lieu ne figure sur aucune carte du royaume.' : 'Vers quel lieu dirigez-vous vos pas ?';
    return intention.inconnu ? refuse('deplacement', reason, otherWays(session)) : ask(reason, otherWays(session));
  }
  if (target === session.place) {
    if (!isInside(session)) return guards(session, 'deplacement');
    return refuse('deplacement', `Vous vous trouvez déjà ${to(placeName(target))}.`, ['Je regarde autour de moi', ...otherWays(session)]);
  }
  if (intention.secret) {
    const way = passage(session, session.place, target);
    if (!way.open) return refuse('deplacement', way.reason, ['Je regarde autour de moi']);
  }

  const path = route(session, session.place, target);
  if (!path.length) return refuse('deplacement', `Aucun chemin connu ne mène ${to(placeName(target))}.`, otherWays(session));

  const from = session.place;
  const walked = [];
  const blows = [];
  let stop = null;
  let first = false;
  for (const next of path) {
    if (walked.length >= availablePa) { stop = { why: 'pa' }; break; }
    const here = getSession(session.gameId, session.userId);
    const way = passage(here, here.place, next);
    if (!way.open) { stop = { why: 'barre', reason: way.reason }; break; }
    const done = step(here, next);
    if (done.blow) blows.push(done.blow);
    if (session.player.mort) { stop = { why: 'mort' }; break; }
    first = done.first;
    walked.push(next);
  }

  if (!walked.length && stop?.why === 'barre') {
    const enemy = session.room.room_enemies[0];
    return refuse('deplacement', stop.reason, [enemy && `J’attaque ${the(enemy.name)}`, ...otherWays(session, target)].filter(Boolean));
  }

  const here = session.player.playerStats.location;
  const arrived = here === target;
  const now = getSession(session.gameId, session.userId);
  const inside = isInside(now);
  const sheet = get('place', here);
  const mood = sheet.ambiance[0].toLowerCase() + sheet.ambiance.slice(1);
  const scene = first ? sheet.discovery_text : `Vous voilà ${to(sheet.name)}. L’atmosphère est ${mood}`;
  const guarded = sheet.access_condition && inside && sheet.sous_zone.some((z) => z.acces_condition === sheet.access_condition);

  const parts = [];
  if (blows.length) parts.push(blows.map((b) => `${The(b.name)} vous frappe au moment où vous lui tournez le dos (${b.damage} dégâts).`).join(' '));
  if (stop?.why === 'mort') {
    return { success: true, action: 'deplacement', from, destination: from, blows, player_defeated: true, cost: Math.max(1, walked.length), text: `${parts.join(' ')} Vous vous effondrez avant d’avoir fait un pas.` };
  }
  if (walked.length > 1) parts.push(`Vous prenez la route par ${list(walked.slice(0, -1).map((p) => the(placeName(p))))}.`);
  parts.push(guarded ? `À la vue de la langue de Balerion, les gardes relèvent la herse ${of(sheet.name)} sans un mot. ${sheet.sous_zone[0].description}` : scene);
  if (stop?.why === 'pa') parts.push(`La fatigue vous arrête ici : il faudra reprendre la route pour atteindre ${the(placeName(target))}.`);
  if (stop?.why === 'barre') parts.push(stop.reason);

  const suggestions = [];
  if (!arrived && stop?.why === 'pa') suggestions.push(goTo(target));
  return {
    success: true,
    action: 'deplacement',
    from,
    destination: here,
    destination_name: sheet.name,
    chemin: walked.map(placeName),
    arrive: arrived,
    but: placeName(target),
    raison_arret: stop?.reason || (stop ? 'Plus assez de points d’action pour aller plus loin.' : ''),
    blows,
    discovery_text: scene,
    ennemis: now.room.room_enemies.map((e) => e.name),
    cost: walked.length,
    suggestions,
    text: parts.join(' '),
  };
}

module.exports = { move };
