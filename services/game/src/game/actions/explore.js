/** Examiner, ramasser, manipuler les objets du décor, se reposer. */
const { RULES, get, nameOf, npcsAt } = require('../content');
const { isInside, exits, findZone } = require('../geography');
const { sceneIds } = require('../context');
const { advanceQuest } = require('../quests');
const { refuse, ask, has, addItem, removeItem, the, The, goTo, list } = require('./helpers');

function describePlace(session) {
  const place = get('place', session.place);
  const scene = sceneIds(session);
  const closed = !isInside(session) && npcsAt(session.place).length;
  const lines = [place.description];
  if (closed) lines.push(place.discovery_text);
  if (scene.npcs.length) lines.push(`${list(scene.npcs.map((id) => nameOf('npc', id)))} se ${scene.npcs.length > 1 ? 'tiennent' : 'tient'} là.`);
  if (session.room.room_enemies.length) lines.push(`Danger : ${list(session.room.room_enemies.map((e) => e.name))}.`);
  const things = [...session.room.room_items.map((i) => i.name), ...scene.objects.map((id) => nameOf('object', id))];
  if (things.length) lines.push(`À portée de main : ${list(things)}.`);
  lines.push(`Chemins : ${exits(session).map((e) => (e.open ? e.name : `${e.name} (barré)`)).join(', ')}.`);
  return lines.join(' ');
}

const result = (description, extra = {}) => ({ success: true, action: 'examen', flavor_only: true, description, text: description, ...extra });

function examine(session, intention, { message }) {
  const scene = sceneIds(session);
  const target = intention.cible;
  const zone = findZone(session.place, message);

  if (target?.kind === 'object') {
    if (!scene.objects.includes(target.id)) return refuse('examen', `${The(nameOf('object', target.id))} n’est pas ici.`, ['Je regarde autour de moi', goTo(get('object', target.id).locations[0].place)]);
    const sheet = get('object', target.id);
    const reading = sheet.interactions.find((i) => i.type === 'examiner' && !i.loot_table.length && target.id !== RULES.enigme?.object);
    const used = session.world.objects[target.id]?.utilise ? ' Il est vide.' : '';
    return result(`${reading ? reading.success_text : sheet.description}${used}`, { target: sheet.name, suggestions: reading || used ? [] : [`J’utilise ${the(sheet.name)}`] });
  }
  if (target?.kind === 'monster') {
    const enemy = session.room.room_enemies.find((e) => e.id === target.id);
    if (!enemy) return refuse('examen', `Pas de trace ${target.id === 'dragon' ? 'de Balerion' : 'de cette créature'} ici.`, ['Je regarde autour de moi']);
    return result(`${get('monster', enemy.id).description} (${enemy.hp}/${enemy.max_hp} points de vie)`, { target: enemy.name, suggestions: [`J’attaque ${the(enemy.name)}`] });
  }
  if (target?.kind === 'npc') {
    if (!scene.npcs.includes(target.id)) return refuse('examen', `${The(nameOf('npc', target.id))} n’est pas ici.`, ['Je regarde autour de moi']);
    return result(get('npc', target.id).description, { target: nameOf('npc', target.id), suggestions: [`Je parle à ${the(nameOf('npc', target.id))}`] });
  }
  if (target?.kind === 'item') {
    const visible = [...scene.items, ...scene.offered, ...scene.inventory].includes(target.id);
    if (visible) return result(get('item', target.id).description, { target: nameOf('item', target.id) });
    return refuse('examen', `Vous ne voyez rien de tel ici : ${nameOf('item', target.id)}.`, ['Je regarde autour de moi']);
  }
  if (zone) {
    const open = !zone.acces_condition || zone.type !== 'passage-secret';
    return result(open ? zone.description : 'L’eau tombe en un mur blanc et assourdissant. Derrière, on ne devine que la roche.', { target: zone.name });
  }
  if (target?.kind === 'place' && target.id !== session.place) {
    return refuse('examen', `${The(nameOf('place', target.id))} est trop loin pour être observé d’ici.`, [goTo(target.id)]);
  }
  return result(describePlace(session), { target: 'lieu' });
}

/** Un monstre qui rôde dans le même recoin garde ce qui s'y trouve. */
function guardian(session, itemId) {
  const corner = get('item', itemId).place?.sous_zone;
  return corner && session.room.room_enemies.find((e) => get('monster', e.id).place.some((p) => p.sous_zone === corner));
}

function pickup(session, intention, ctx) {
  const { player, room } = session;
  const scene = sceneIds(session);
  const id = intention.objet?.id;
  if (!id) {
    if (!room.room_items.length) return refuse('ramassage', 'Rien à ramasser par ici, en tout cas rien de tel.', ['Je regarde autour de moi']);
    return ask(`Que voulez-vous prendre ? À portée de main : ${list(room.room_items.map((i) => i.name))}.`, room.room_items.map((i) => `Je prends ${the(i.name)}`));
  }
  const onGround = room.room_items.find((i) => i.id === id);
  if (!onGround) {
    if (scene.offered.includes(id)) return require('./social').request(session, intention, ctx);
    const chest = scene.objects.find((o) => get('object', o).interactions.some((i) => i.loot_table.some((l) => l.item === id)) && !session.world.objects[o]?.utilise);
    if (chest) return interact(session, { ...intention, cible: { kind: 'object', id: chest } }, ctx);
    if (has(player, id)) return refuse('ramassage', `${The(nameOf('item', id))} est déjà dans votre besace.`);
    return refuse('ramassage', `Il n’y a rien de tel ici. ${The(nameOf('item', id))} ne se trouve pas par un simple vœu.`,
      [...room.room_items.map((i) => `Je prends ${the(i.name)}`), 'Je regarde autour de moi']);
  }
  const guard = guardian(session, id);
  if (guard && !player.effets.discretion) {
    return refuse('ramassage', `${The(guard.name)} rôde tout près et ne vous laissera pas approcher. Il faut l’écarter, ou agir sans être vu.`, [`J’attaque ${the(guard.name)}`]);
  }
  if (guard) player.effets.discretion = false;
  // Une cueillette repousse : chaque voyageur peut prendre la sienne, une à la fois.
  const grows = get('place', session.place).sous_zone.some((z) => z.type === 'recolte' && z.name === get('item', id).place.sous_zone);
  if (grows && has(player, id)) return refuse('ramassage', `Une seule suffit : vous portez déjà ${the(onGround.name)}.`);
  if (!grows) room.room_items.splice(room.room_items.indexOf(onGround), 1);
  const item = addItem(player, id);
  const quest = RULES.distillation?.ingredient === id ? advanceQuest(session, RULES.distillation.quest, 2) : null;
  return { success: true, action: 'ramassage', item, quete: quest, text: `Vous glissez ${the(item.name)} dans votre besace. ${get('item', id).description}` };
}

/** Objets du décor : tout vient de leur fiche (texte, objets requis, butin). */
function interact(session, intention) {
  const { player, world } = session;
  const id = intention.cible?.id;
  const scene = sceneIds(session);
  if (!id || !get('object', id)) {
    return ask('Que voulez-vous manipuler ?', scene.objects.map((o) => `J’utilise ${the(nameOf('object', o))}`));
  }
  const sheet = get('object', id);
  if (!scene.objects.includes(id)) {
    return refuse('interaction', `${The(sheet.name)} n’est pas ici.`, [goTo(sheet.locations[0].place)]);
  }

  if (id === RULES.enigme?.object) {
    if (intention.quitter) {
      if (!player.surLaBarque) return refuse('interaction', 'Vous êtes déjà sur la rive.');
      player.surLaBarque = false;
      return { success: true, action: 'interaction', objet: sheet.name, text: 'Quelques coups de rame dans la brume, et le bois de la barque racle doucement le ponton. Vous voilà de retour sur la rive.' };
    }
    if (player.surLaBarque) return refuse('interaction', 'Vous êtes déjà à bord, au milieu des eaux brumeuses.', [`Je parle à ${the(nameOf('npc', RULES.enigme.npc))}`]);
    player.surLaBarque = true;
    return {
      success: true, action: 'interaction', objet: sheet.name, text: sheet.interactions[0].success_text,
      suggestions: [`Je parle à ${the(nameOf('npc', RULES.enigme.npc))}`, 'Je retourne sur la rive en barque'],
    };
  }

  const use = sheet.interactions[0];
  const state = (world.objects[id] ??= {});
  if (state.utilise && !sheet.reusable) return refuse('interaction', use.fail_text, ['Je regarde autour de moi']);
  const missing = use.requires_items.find((r) => !has(player, r.item));
  if (missing) {
    const keeper = session.allies.find((a) => has(a.player, missing.item));
    return refuse('interaction', keeper ? `${use.fail_text} C’est ${nameOf('character', keeper.player.personnageId)} qui le porte.` : use.fail_text);
  }
  if (use.type === 'craft') {
    const smith = npcsAt(session.place)[0];
    if (smith && (world.npcs[smith]?.hostile || world.npcs[smith]?.vaincu)) return refuse('interaction', `Sans ${the(nameOf('npc', smith))}, le métal reste froid.`);
  }
  if (use.consumes_items) for (const r of use.requires_items) removeItem(player, r.item);
  const gained = use.loot_table.map((l) => addItem(player, l.item));
  if (!sheet.reusable) state.utilise = true;
  return { success: true, action: 'interaction', objet: sheet.name, items: gained, text: use.success_text };
}

function rest(session) {
  const { stats } = session;
  const spot = (RULES.repos || []).find((r) => r.place === session.place);
  if (!spot) return refuse('repos', 'L’endroit ne se prête pas au repos.', (RULES.repos || []).map((r) => goTo(r.place)));
  if (stats.hp >= stats.max_hp) return refuse('repos', 'Vous n’avez ni blessure ni fatigue à soigner.');
  const before = stats.hp;
  stats.hp = Math.min(stats.max_hp, stats.hp + spot.soin);
  return { success: true, action: 'repos', hp_gained: stats.hp - before, new_hp: stats.hp, max_hp: stats.max_hp, text: `${spot.texte} (+${stats.hp - before} points de vie)` };
}

module.exports = { examine, pickup, interact, rest, describePlace };
