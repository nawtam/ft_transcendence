/**
 * Questions au maître du jeu : 0 PA, et la réponse vient des faits de la partie.
 *
 * Les secrets de 80-secrets.md ne sont jamais cités. On s'appuie sur ce que le
 * joueur voit, sur les indices publics de l'objectif et sur ce qu'on lui a déjà dit.
 */
const { OBJECTIVE, get, nameOf, placeName, searchLore } = require('../content');
const { sceneIds } = require('../context');
const { exits, route, passage } = require('../geography');
const { activeSteps } = require('../quests');
const { chooseWeapon, defenseOf } = require('../combat');
const { describePlace } = require('./explore');
const { the, The, to, goTo, list, has, placeOfNpc } = require('./helpers');

const LOOK = 'Je regarde autour de moi';
const reply = (text, suggestions = []) => ({ success: true, action: 'question', text, suggestions: suggestions.slice(0, 4) });
const openWays = (session) => exits(session).filter((e) => e.open).map((e) => goTo(e.id));
const elsewhere = (session, places) => places.filter((p) => p !== session.place).map(goTo);

function waysOut(session) {
  const ways = exits(session);
  const names = ways.map((e) => `${e.name}${e.open ? '' : ' (barré)'}`);
  return reply(`Vous vous trouvez ${to(placeName(session.place))}. De là, vous pouvez rejoindre : ${names.join(', ')}. ${ways.map((e) => e.description).join(' ')}`, openWays(session));
}

function itinerary(session, target) {
  const name = nameOf(target.kind, target.id);
  const place = { npc: () => placeOfNpc(target.id), monster: () => get('monster', target.id).place[0].place, object: () => get('object', target.id).locations[0].place }[target.kind]?.() || target.id;
  if (place === session.place) return reply(target.kind === 'place' ? `Vous y êtes déjà : ${name}.` : `${The(name)} est ici même.`);
  const who = target.kind === 'place' ? '' : `${name} : ${placeName(place)}. `;
  const path = route(session, session.place, place);
  if (!path.length) return reply(`${who}Aucun chemin connu n’y mène pour l’instant.`, openWays(session));
  const first = passage(session, session.place, path[0]);
  return reply(`${who}Le chemin : ${path.map(placeName).join(', puis ')} (${path.length} PA).${first.open ? '' : ` Mais attention : ${first.reason}`}`, first.open ? [goTo(place)] : openWays(session));
}

/** Ce que le joueur a le droit de savoir sur la façon de battre un adversaire. */
function howToBeat(session, target) {
  const { player, world } = session;
  if (target.kind === 'npc') return reply(`${nameOf('npc', target.id)} n’est pas votre ennemi. ${get('npc', target.id).description}`);
  const weapon = chooseWeapon(player);
  if (target.id !== 'dragon') {
    return reply(`${get('monster', target.id).description} Votre arme : ${weapon.name}. Votre défense : ${defenseOf(player)}. Une attaque coûte 2 PA et enchaîne trois passes d’armes.`);
  }
  if (world.flags.includes('vaincu:dragon')) return reply('Balerion n’est plus. Il reste à porter sa langue au Roi Aegon, au château.', elsewhere(session, ['chateau']));

  const ready = [];
  if (weapon.pierce) ready.push('Excalibur peut percer ses écailles');
  if (has(player, 'poison-dragon') || player.effets.venin) ready.push('le Venin d’Ombre peut ronger son sang');
  if (has(player, 'bouclier-valyrien')) ready.push('l’écu valyrien amortira ses coups');
  const said = player.dits || {};
  const heard = [];
  if (said.forgeron?.includes(1)) heard.push('Garrick vous a parlé d’un acier rare, caché dans les ruines, dont il ferait un bouclier');
  if (said.sorcier?.includes(1)) heard.push('Malakor sait tirer d’une Fleur de Lune un poison contre le dragon');
  if (said['dame-du-lac']?.includes(1)) heard.push('la Dame du Lac promet une lame sacrée à qui perce son énigme');
  return reply([
    'L’acier ordinaire plie sur les écailles d’ébène de Balerion : l’affronter sans préparation, c’est mourir.',
    ready.length ? `Vous n’êtes pas démuni : ${list(ready)}.` : OBJECTIVE.steps[0].indices,
    heard.length ? `Vous vous souvenez : ${list(heard)}.` : '',
    OBJECTIVE.steps[1].indices,
  ].filter(Boolean).join(' '), ready.length ? elsewhere(session, ['foret-sombre']) : elsewhere(session, ['taverne', 'forge', 'lac']));
}

function nextGoal(session) {
  return reply(activeSteps(session).map((s) => `${s.quete} : ${s.texte.replace(/\.$/, '')}.${s.indices ? ` ${s.indices}` : ''}`).join(' '), openWays(session));
}

/** Idées tirées de ce qui est réellement présent : jamais une piste impossible. */
function ideas(session) {
  const scene = sceneIds(session);
  return [
    ...scene.enemies.slice(0, 1).map((id) => `J’attaque ${the(nameOf('monster', id))}`),
    ...scene.npcs.slice(0, 1).map((id) => `Je parle à ${the(nameOf('npc', id))}`),
    ...scene.items.slice(0, 1).map((id) => `Je prends ${the(nameOf('item', id))}`),
    ...scene.objects.slice(0, 1).map((id) => `J’examine ${the(nameOf('object', id))}`),
    ...openWays(session),
  ].slice(0, 4);
}

const help = (session) => reply('Dites simplement ce que fait votre personnage : se déplacer, examiner, parler, donner, prendre, utiliser (1 PA), attaquer ou se reposer (2 PA). Poser une question ne coûte rien.', ideas(session));

function sheetOf(session, target) {
  const sheet = get(target.kind, target.id);
  const scene = sceneIds(session);
  const hidden = (target.kind === 'object' && !scene.objects.includes(target.id))
    || (target.kind === 'item' && ![...scene.items, ...scene.offered, ...scene.inventory].includes(target.id));
  if (hidden) return reply(`${sheet.name} : ce nom circule dans le royaume, mais vous n’avez rien de tel sous les yeux.`, [LOOK]);
  return reply(`${sheet.name}. ${sheet.description}`, target.kind === 'place' ? elsewhere(session, [target.id]) : []);
}

function whereToGet(session, target) {
  const scene = sceneIds(session);
  const name = nameOf(target.kind, target.id);
  if (target.kind === 'object') return itinerary(session, target);
  if (target.kind === 'character') return sheetOf(session, target);
  if (scene.inventory.includes(target.id)) return reply(`${The(name)} est dans votre besace.`);
  if ([...scene.items, ...scene.offered].includes(target.id)) return reply(`${The(name)} est ici même.`, [`Je prends ${the(name)}`]);
  return reply(`${name} : nul ne vous le dira sans échange. Interrogez ceux qui vivent ici, chacun garde un morceau de la réponse.`, elsewhere(session, ['taverne', 'forge']));
}

function possible(session, target) {
  const scene = sceneIds(session);
  if (!target) return help(session);
  if (target.kind === 'place') return itinerary(session, target);
  const name = the(nameOf(target.kind, target.id));
  const idea = {
    npc: scene.npcs.includes(target.id) && `Je parle à ${name}`,
    monster: scene.enemies.includes(target.id) && `J’attaque ${name}`,
    object: scene.objects.includes(target.id) && `J’utilise ${name}`,
    item: ([...scene.items, ...scene.offered].includes(target.id) && `Je prends ${name}`) || (scene.inventory.includes(target.id) && `J’utilise ${name}`),
  }[target.kind];
  return idea ? reply('Rien ne vous en empêche. À vous de le tenter.', [idea]) : sheetOf(session, target);
}

function question(session, intention, { message }) {
  const { player, stats } = session;
  const target = intention.cible;
  switch (target || !['itineraire', 'obtenir', 'fiche'].includes(intention.sujet) ? intention.sujet : 'aide') {
    case 'sorties': return waysOut(session);
    case 'itineraire': return itinerary(session, target);
    case 'vaincre': return howToBeat(session, target || { kind: 'monster', id: 'dragon' });
    case 'objectif': return nextGoal(session);
    case 'obtenir': return whereToGet(session, target);
    case 'lieu': return reply(`${placeName(session.place)}. ${describePlace(session)}`, ideas(session));
    case 'inventaire': return reply(`Votre besace : ${list(stats.inventory.map((i) => i.name)) || 'vide'}.`);
    case 'etat': return reply(`Il vous reste ${stats.hp} points de vie sur ${stats.max_hp}. Arme : ${chooseWeapon(player).name}. Défense : ${defenseOf(player)}.`);
    case 'aide': return help(session);
    case 'possible': return possible(session, target);
    case 'fiche': return sheetOf(session, target);
    default: {
      const lore = searchLore(message);
      return lore
        ? { ...reply(lore.text.slice(0, 600)), savoir: lore.title }
        : reply('Le royaume garde le silence sur ce point. Interrogez ses habitants, ou demandez où aller et que faire.', ['Que dois-je faire ?', 'Où puis-je aller ?']);
    }
  }
}

module.exports = { question, ideas };
