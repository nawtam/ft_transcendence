/** Attaquer, utiliser un objet ou une capacité. */
const { RULES, get, nameOf } = require('../content');
const { sceneIds } = require('../context');
const { fight, lootOf } = require('../combat');
const { failQuestsOf, partyHolds } = require('../quests');
const { exits } = require('../geography');
const { refuse, ask, has, removeItem, the, The, of, goTo, list } = require('./helpers');

const LOOK = 'Je regarde autour de moi';

function fightText(r) {
  const arms = r.weapon === 'poings nus' ? 'à mains nues' : `à l’aide ${of(r.weapon)}`;
  const opening = `Vous engagez ${the(r.target)} ${arms} : ${r.rounds_count} passe${r.rounds_count > 1 ? 's' : ''} d’armes, ${r.total_player_damage} dégâts portés`;
  const cost = r.total_enemy_damage ? `, ${r.total_enemy_damage} reçus.` : ', aucun reçu.';
  if (r.enemy_killed) return `${opening}${cost} ${The(r.target)} s’effondre. Il vous reste ${r.player_hp_left} points de vie.`;
  if (r.enemy_fled) return `${opening}${cost} ${The(r.target)}, en sang, prend la fuite dans les ombres.`;
  if (r.player_defeated) return `${opening}${cost} Vos genoux plient, l’acier vous échappe : le royaume de Lancélion perd un héros.`;
  const hint = r.scales ? ' Votre lame crisse sur ses écailles sans y laisser de marque : il faudrait une arme d’une autre nature.' : '';
  return `${opening}${cost} ${The(r.target)} tient encore debout (${r.hp_left}/${r.max_hp}).${hint}`;
}

function attackMonster(session, target, weaponId) {
  const { player, world, room } = session;
  const here = sceneIds(session).enemies;
  const enemy = room.room_enemies.find((e) => e.id === target.id);
  const sheet = get('monster', target.id);
  if (!enemy) {
    const gone = world.flags.includes(`vaincu:${target.id}`);
    return refuse('attaque', gone ? `${The(sheet.name)} est déjà vaincu.` : `${The(sheet.name)} n’est pas ici.`,
      here.length ? [...new Set(here)].map((id) => `J’attaque ${the(nameOf('monster', id))}`) : [LOOK]);
  }
  let loot = [];
  const r = fight(session, enemy, sheet.stats, {
    weaponId,
    behavior: sheet.behavior,
    onDown: (outcome) => {
      room.room_enemies.splice(room.room_enemies.indexOf(enemy), 1);
      if (outcome !== 'victory') return;
      if (!world.flags.includes(`vaincu:${target.id}`)) world.flags.push(`vaincu:${target.id}`);
      loot = lootOf(sheet.loot);
      player.playerStats.inventory.push(...loot);
    },
  });
  return {
    success: true, action: 'attaque', ...r, items: loot,
    text: fightText(r) + (loot.length ? ` Vous récupérez : ${list(loot.map((i) => i.name))}.` : ''),
    suggestions: r.outcome === 'ongoing' ? [`J’attaque ${the(r.target)}`] : [],
  };
}

/** Frapper quelqu'un de pacifique : aide perdue pour toujours, d'où la confirmation. */
function attackNpc(session, target, intention) {
  const { player, world } = session;
  const { id } = target;
  const sheet = get('npc', id);
  if (!sceneIds(session).npcs.includes(id)) return refuse('attaque', `${The(sheet.name)} n’est pas à portée.`, [LOOK]);
  const state = (world.npcs[id] ??= {});
  if (!state.hostile && !intention.confirme) {
    const question = `${sheet.name} ne vous menace pas. Lever la main sur ${the(sheet.name)} vous privera à jamais de son aide. Vous confirmez ?`;
    player.attente = { type: 'confirmer', intention: { type: 'attaque', cible: target, objet: intention.objet }, question, genre: 'npc', options: [id] };
    return ask(question, ['Oui, je confirme', 'Non']);
  }
  const failed = state.hostile ? [] : failQuestsOf(session, id);
  Object.assign(state, { hostile: true, hp: state.hp ?? sheet.combat_stats.hp });
  const enemy = { id, name: sheet.name, hp: state.hp, max_hp: sheet.combat_stats.hp };
  let loot = [];
  const r = fight(session, enemy, sheet.combat_stats, {
    weaponId: intention.objet?.id,
    onDown: () => {
      state.vaincu = true;
      loot = lootOf(sheet.loot).filter((i) => !partyHolds(session, i.id));
      player.playerStats.inventory.push(...loot);
    },
  });
  state.hp = enemy.hp;
  return {
    success: true, action: 'attaque', ...r, hostile: true, items: loot, quete: failed[0] || null,
    text: [fightText(r), ...failed.map((q) => q.texte), loot.length && `Vous récupérez : ${list(loot.map((i) => i.name))}.`].filter(Boolean).join(' '),
  };
}

function attack(session, intention) {
  const names = [...new Set(sceneIds(session).enemies)];
  if (intention.cible?.kind === 'npc') return attackNpc(session, intention.cible, intention);
  if (intention.cible) return attackMonster(session, intention.cible, intention.objet?.id);
  if (!names.length) return refuse('attaque', 'Aucun adversaire ici.', [LOOK, ...exits(session).filter((e) => e.open).map((e) => goTo(e.id))]);
  if (names.length > 1) {
    session.player.attente = { type: 'preciser', action: 'attaque', champ: 'cible', genre: 'monster', options: names, question: 'Qui visez-vous ?' };
    return ask(`Qui visez-vous ? ${list(names.map((n) => nameOf('monster', n)))} vous font face.`, names.map((n) => `J’attaque ${the(nameOf('monster', n))}`));
  }
  return attackMonster(session, { kind: 'monster', id: names[0] }, intention.objet?.id);
}

/** Le savoir de Morvan renforce la préparation suivante, une seule fois. */
function alchemy(player) {
  if (!player.effets.savoir) return 1;
  player.effets.savoir = false;
  return RULES.capacites[player.personnageId]?.multiplicateur_alchimie || 1;
}

/** Soigne un héros sans dépasser son maximum. Renvoie les points rendus. */
function heal(target, amount) {
  const stats = target.playerStats;
  const before = stats.hp;
  stats.hp = Math.min(stats.max_hp, before + Math.round(amount));
  return stats.hp - before;
}

function use(session, intention) {
  const { player, stats } = session;
  const usable = stats.inventory.filter((i) => i.type === 'consommable');
  const hints = usable.map((i) => `J’utilise ${the(i.name)}`);
  const id = intention.objet?.id;
  if (!id) return usable.length ? ask('Que voulez-vous utiliser ?', hints) : refuse('utilisation', 'Vous ne portez rien qui s’utilise ainsi.', [LOOK]);
  if (!has(player, id)) return refuse('utilisation', `Vous ne possédez pas ${the(nameOf('item', id))}.`, hints);
  const sheet = get('item', id);

  if (sheet.effects.soin) {
    const wanted = intention.cible?.kind === 'character' && intention.cible.id !== player.personnageId ? intention.cible.id : null;
    const ally = wanted && session.allies.find((a) => a.player.personnageId === wanted);
    if (wanted && !ally) return refuse('utilisation', `${nameOf('character', wanted)} n’est pas à vos côtés.`);
    const target = ally ? ally.player : player;
    const body = target.playerStats;
    if (body.hp >= body.max_hp) return refuse('utilisation', 'Aucune blessure à soigner : gardez cette fiole précieuse.');
    removeItem(player, id);
    const gained = heal(target, sheet.effects.soin * alchemy(player));
    return {
      success: true, action: 'utilisation', item: sheet.name, hp_gained: gained, new_hp: body.hp, max_hp: body.max_hp,
      text: `${sheet.name} : une chaleur bleutée parcourt ${ally ? `les veines ${of(nameOf('character', wanted))}` : 'vos veines'}. +${gained} points de vie (${body.hp}/${body.max_hp}).`,
    };
  }
  if (sheet.effects.poison) {
    removeItem(player, id);
    player.effets.venin = Math.round(sheet.effects.poison * alchemy(player));
    return { success: true, action: 'utilisation', item: sheet.name, text: `Vous versez ${the(sheet.name)} le long de votre lame. Le métal noircit et fume : le prochain ennemi frappé en gardera la morsure, écailles ou non.` };
  }
  if (['arme', 'armure'].includes(sheet.type)) {
    return { success: true, action: 'utilisation', item: sheet.name, cost: 0, text: `${The(sheet.name)} est à portée de main : vous vous en servirez de vous-même au prochain combat.` };
  }
  return refuse('utilisation', `${The(sheet.name)} ne s’utilise pas ainsi.${sheet.usable ? ' Mieux vaudrait l’offrir à quelqu’un.' : ''}`);
}

function ability(session, intention) {
  const { player, world } = session;
  const sheet = get('character', player.personnageId);
  const rule = RULES.capacites[player.personnageId];
  if (!sheet || !rule) return refuse('pouvoir', 'Vous n’avez pas de capacité particulière.');
  const { name } = sheet.special_ability;
  const wait = (player.capaciteTour || 0) - world.tour;
  if (wait > 0) return refuse('pouvoir', `${name} demande encore ${wait} tour${wait > 1 ? 's' : ''} de repos.`);

  let text;
  let gained = 0;
  if (rule.effet === 'soin') {
    const hurt = [...session.allies, { player }].filter((m) => !m.player.mort && m.player.playerStats.hp < m.player.playerStats.max_hp);
    const target = (hurt.find((m) => m.player.personnageId === intention.cible?.id)
      || hurt.sort((a, b) => a.player.playerStats.hp - b.player.playerStats.hp)[0])?.player;
    if (!target) return refuse('pouvoir', 'Personne n’est blessé à vos côtés.');
    gained = heal(target, rule.soin);
    const whose = target === player ? 'Vos plaies' : `Les plaies ${of(nameOf('character', target.personnageId) || target.username)}`;
    text = `Vos paumes s’ouvrent et une eau claire y perle. ${whose} se referment (+${gained} points de vie).`;
  } else if (rule.effet === 'rempart') {
    player.effets.rempart = world.tour + 1;
    text = 'Vous plantez vos pieds dans le sol, garde haute. Jusqu’à la fin du prochain tour, les coups destinés à vos compagnons seront pour vous, et votre défense s’en trouve renforcée.';
  } else if (rule.effet === 'discretion') {
    player.effets.discretion = true;
    text = 'Votre souffle se fait mince, votre pas disparaît. Votre prochaine action passera inaperçue, et votre prochain coup trouvera la faille.';
  } else {
    player.effets.savoir = true;
    text = sceneIds(session).riddle ? RULES.enigme.indice_savoir : 'Les vieux traités vous reviennent en mémoire. La prochaine préparation alchimique que vous emploierez sera d’une force redoublée.';
  }
  player.capaciteTour = world.tour + rule.delai_tours;
  return { success: true, action: 'pouvoir', capacite: name, hp_gained: gained || undefined, text };
}

module.exports = { attack, use, ability };
