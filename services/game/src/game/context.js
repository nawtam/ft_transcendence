/**
 * Ce que le joueur a sous les yeux, sous trois formes :
 *   sceneIds     identifiants, pour l'interpréteur et les règles
 *   aiContext    ce qui part vers l'IA : le lieu, les présents, le sac, les quêtes. Rien d'autre.
 *   publicScene  ce qui s'affiche sur la page de jeu
 */
const { WORLD, RULES, CLASS_LABELS, get, nameOf, npcsAt, objectsAt } = require('./content');
const { exits, isInside } = require('./geography');
const { activeSteps } = require('./quests');

/** PNJ visibles : derrière une porte fermée, on ne voit personne. */
function visibleNpcs(session) {
  const gone = (id) => session.world.npcs[id]?.vaincu || session.world.npcs[id]?.parti;
  return isInside(session) ? npcsAt(session.place).filter((id) => !gone(id)) : [];
}

function offeredItems(npcIds, world) {
  return npcIds.filter((id) => !world.npcs[id]?.hostile).flatMap((id) => get('npc', id).sells);
}

function riddleOpen(session) {
  const riddle = RULES.enigme;
  return Boolean(riddle && session.player.surLaBarque && session.world.flags.includes('enigme-posee') && !session.world.flags.includes('enigme-resolue')
    && !session.world.npcs[riddle.npc]?.hostile);
}

function sceneIds(session) {
  const npcs = visibleNpcs(session);
  return {
    place: session.place,
    exits: exits(session).map((e) => e.id),
    npcs,
    enemies: session.room.room_enemies.map((e) => e.id),
    items: session.room.room_items.map((i) => i.id),
    offered: offeredItems(npcs, session.world),
    objects: objectsAt(session.place),
    inventory: session.stats.inventory.map((i) => i.id),
    allies: session.allies.map((a) => a.player.personnageId).filter(Boolean),
    water: WORLD.events['profanation-lac']?.event_place?.includes(session.place) || false,
    ability: [get('character', session.player.personnageId)?.special_ability.name].filter(Boolean),
    riddle: riddleOpen(session),
    pending: session.player.attente,
  };
}

const named = (kind) => (id) => ({ id, nom: nameOf(kind, id) });

function aiContext(session) {
  const scene = sceneIds(session);
  const { player, stats } = session;
  const character = get('character', player.personnageId);
  let pending = null;
  if (scene.riddle) pending = { type: 'enigme', question: get('npc', RULES.enigme.npc).idle_lines[RULES.enigme.replique] };
  else if (player.attente) pending = { type: player.attente.type, question: player.attente.question || '', options: (player.attente.options || []).map((id) => nameOf(player.attente.genre || 'item', id)) };
  return {
    lieu: named('place')(session.place),
    sorties: exits(session).map((e) => ({ id: e.id, nom: e.name, ouvert: e.open })),
    personnes: scene.npcs.map(named('npc')),
    ennemis: session.room.room_enemies.map((e) => ({ id: e.id, nom: e.name, pv: e.hp })),
    objets: [...scene.items, ...scene.offered].map(named('item')),
    decor: scene.objects.map((id) => ({ ...named('object')(id), action: get('object', id).interactions[0]?.label || '' })),
    compagnons: session.allies.map((a) => ({ id: a.userId, nom: nameOf('character', a.player.personnageId) || a.player.username })),
    joueur: {
      nom: character?.name || player.username || 'Aventurier',
      classe: CLASS_LABELS[character?.type] || 'Aventurier',
      pv: stats.hp,
      pv_max: stats.max_hp,
      inventaire: stats.inventory.map(({ id, name }) => ({ id, nom: name })),
      capacite: character?.special_ability.name || '',
      en_barque: Boolean(player.surLaBarque),
    },
    quetes: activeSteps(session).map((s) => s.texte),
    // Les noms des lieux sont sur la carte affichée au joueur : rien n'est dévoilé.
    carte: WORLD.map.map((c) => named('place')(c.place)),
    attente: pending,
  };
}

function publicScene(session) {
  const scene = sceneIds(session);
  const place = get('place', session.place);
  return {
    id: session.place,
    name: place?.name || session.place,
    description: place?.description || '',
    asset: place?.asset || '',
    exits: exits(session).map(({ id, name, open, reason }) => ({ id, name, open, reason: open ? '' : reason })),
    enemies: session.room.room_enemies.map((e) => ({ id: e.id, name: e.name, hp: e.hp, maxHp: e.max_hp, asset: get('monster', e.id)?.asset || '' })),
    items: session.room.room_items.map((i) => ({ id: i.id, name: i.name, asset: get('item', i.id)?.asset || '' })),
    npcs: scene.npcs.map((id) => ({ id, name: nameOf('npc', id), asset: get('npc', id).asset, hostile: Boolean(session.world.npcs[id]?.hostile) })),
    objects: scene.objects.map((id) => ({ id, name: nameOf('object', id), asset: get('object', id).asset, used: Boolean(session.world.objects[id]?.utilise) })),
  };
}

module.exports = { sceneIds, aiContext, publicScene, visibleNpcs, riddleOpen };
