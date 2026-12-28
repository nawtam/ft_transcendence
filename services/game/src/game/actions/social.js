/** Parler, donner, demander, répondre : tout ce qui passe par quelqu'un. */
const { RULES, get, nameOf } = require('../content');
const { evaluate } = require('../conditions');
const { isInside, exits } = require('../geography');
const { sceneIds } = require('../context');
const { significant, similarity } = require('../text');
const { advanceQuest, finishQuest, win } = require('../quests');
const { refuse, ask, has, addItem, removeItem, the, The, to, goTo, list, speech, placeOfNpc } = require('./helpers');

const { enigme: RIDDLE, offrande: OFFERING, distillation: BREW } = RULES;
const TALKATIVE = 6; // charisme à partir duquel on obtient une réplique de plus
const KING = 'roi';
const TONGUE = 'langue-dragon';
const FORGE = { npc: 'forgeron', item: 'bouclier-valyrien', needs: 'acier-valyrien', object: 'enclume' };

/** Portes closes : seuls les gardes répondent. */
function guards(session, action) {
  return refuse(action, 'Les gardes croisent leurs hallebardes : « Nul n’entre sans la preuve que le fléau ailé a été vaincu. »',
    exits(session).filter((e) => e.open).map((e) => goTo(e.id)), { lieu_ferme: get('place', session.place).name });
}

/** Le PNJ visé est-il là et bien disposé ? Renvoie { id } ou { answer: refus }. */
function reach(session, wanted, action) {
  const scene = sceneIds(session);
  if (wanted && !scene.npcs.includes(wanted)) {
    if (session.world.npcs[wanted]?.vaincu) return { answer: refuse(action, `${nameOf('npc', wanted)} ne parlera plus à personne.`) };
    if (placeOfNpc(wanted) === session.place && !isInside(session)) return { answer: guards(session, action) };
    return { answer: refuse(action, `${The(nameOf('npc', wanted))} n’est pas ici. Cherchez plutôt ${to(nameOf('place', placeOfNpc(wanted)))}.`, [goTo(placeOfNpc(wanted)), ...scene.npcs.map((n) => `Je parle à ${the(nameOf('npc', n))}`)]) };
  }
  if (!wanted && !scene.npcs.length) {
    if (!isInside(session)) return { answer: guards(session, action) };
    return { answer: refuse(action, 'Il n’y a personne à qui parler ici.', exits(session).filter((e) => e.open).map((e) => goTo(e.id))) };
  }
  const id = wanted || scene.npcs[0];
  if (session.world.npcs[id]?.hostile) return { answer: refuse(action, `${nameOf('npc', id)} vous regarde avec haine et refuse le moindre échange.`) };
  return { id };
}

/** Répliques possibles selon l'état de la partie (regles.json), dans l'ordre. */
function linesFor(session, npcId) {
  const rules = RULES.repliques[npcId] || { toujours: get('npc', npcId).idle_lines.map((_, i) => i) };
  return (rules.cas || []).find((c) => evaluate(c.si, session))?.lignes || rules.toujours;
}

function chooseLines(session, npcId, message) {
  const { player } = session;
  const available = linesFor(session, npcId);
  player.dits ??= {};
  const said = (player.dits[npcId] ??= []);
  const words = significant(message);
  let topic = null;
  for (const [subject, index] of Object.entries(RULES.repliques[npcId]?.sujets || {})) {
    if (!available.includes(index)) continue;
    const score = subject.split(' ').filter((s) => words.some((w) => similarity(w, s) >= 0.9)).length;
    if (score && (!topic || score > topic.score)) topic = { index, score };
  }
  const next = topic?.index ?? available.find((i) => !said.includes(i)) ?? available[said.length % available.length];
  const chosen = [next];
  if (player.playerStats.charisme >= TALKATIVE) {
    const more = available.find((i) => i !== next && !said.includes(i));
    if (more !== undefined) chosen.push(more);
  }
  for (const i of chosen) if (!said.includes(i)) said.push(i);
  return chosen;
}

const says = (npcId, lines) => `${nameOf('npc', npcId)} : ${lines.map(speech).join(' ')}`;
const voice = (npcId) => ({ nom: nameOf('npc', npcId), voix: get('npc', npcId).voice_tone, caractere: get('npc', npcId).personality });

/** Le roi reçoit la langue de Balerion : fin de la quête principale. */
function audience(session) {
  const npc = get('npc', KING);
  win(session);
  return {
    success: true, action: 'don', pnj: voice(KING), victoire: true,
    text: `${RULES.repliques[KING].audience.map((i) => speech(npc.idle_lines[i])).join(' ')} ${session.world.fin.texte}`,
  };
}

function askBrew(session) {
  const question = 'Malakor lève un doigt écailleux : « Un seul feu bleu, une seule fiole. L’Élixir des Flammes Bleues, pour guérir, ou le Venin d’Ombre, pour le dragon ? »';
  session.player.attente = { type: 'choix', genre: 'item', options: BREW.choix, question };
  return ask(question, BREW.choix.map((id) => `Je choisis ${the(nameOf('item', id))}`));
}

function brew(session, choice) {
  const { player } = session;
  removeItem(player, BREW.ingredient);
  player.attente = null;
  player.distille = true;
  const item = addItem(player, choice);
  advanceQuest(session, BREW.quest, 2);
  return {
    success: true, action: 'don', pnj: voice(BREW.npc), items: [item], quete: finishQuest(session, BREW.quest),
    text: `La Fleur de Lune grésille dans l’alambic, et la flamme bleue monte d’un coup. Malakor vous tend une fiole tiède : ${item.name}. « Maintenant, laisse dormir un vieux Vran. »`,
  };
}

function talk(session, intention, ctx) {
  const target = reach(session, intention.cible?.kind === 'npc' ? intention.cible.id : null, 'dialogue');
  if (target.answer) return target.answer;
  const { id } = target;
  const { player, world } = session;
  const npc = get('npc', id);

  if (id === KING && has(player, TONGUE)) return audience(session);
  if (id === BREW?.npc && has(player, BREW.ingredient) && !player.distille) {
    advanceQuest(session, BREW.quest, 1);
    return askBrew(session);
  }

  let indexes = chooseLines(session, id, ctx.message);
  const suggestions = [];
  let quest = null;
  if (id === RIDDLE?.npc) {
    if (!player.surLaBarque) {
      suggestions.push('Je monte dans la barque');
    } else if (!world.flags.includes('enigme-resolue')) {
      // L'énigme et sa promesse vont ensemble.
      indexes = [RIDDLE.replique, RIDDLE.replique + 1];
      if (!world.flags.includes('enigme-posee')) world.flags.push('enigme-posee');
      quest = advanceQuest(session, RIDDLE.quest, 0);
    }
  }
  if (id === BREW?.npc) quest = advanceQuest(session, BREW.quest, 1);
  if (id === FORGE.npc && has(player, FORGE.needs)) suggestions.push(`Je donne ${the(nameOf('item', FORGE.needs))} ${to(npc.name)}`);

  const lines = indexes.map((i) => npc.idle_lines[i]).filter(Boolean);
  return { success: true, action: 'dialogue', pnj: voice(id), repliques: lines, quete: quest, suggestions, text: says(id, lines) };
}

function give(session, intention, ctx) {
  const { player } = session;
  const giftable = player.playerStats.inventory.filter((i) => i.type !== 'arme');
  const ideas = giftable.map((i) => `Je donne ${the(i.name)}`);
  if (!intention.objet) {
    if (!giftable.length) return refuse('don', 'Votre besace ne contient rien à offrir.');
    return ask(`Que voulez-vous donner ? Vous portez : ${list(giftable.map((i) => i.name))}.`, ideas);
  }
  const id = intention.objet.id;
  if (!has(player, id)) return refuse('don', `Vous ne possédez pas ${the(nameOf('item', id))}.`, ideas);

  // Entre compagnons, l'objet change simplement de mains.
  if (intention.cible?.kind === 'character') {
    const name = nameOf('character', intention.cible.id);
    const ally = session.allies.find((a) => a.player.personnageId === intention.cible.id);
    if (!ally) return refuse('don', `${name} n’est pas à vos côtés.`);
    const item = removeItem(player, id);
    ally.player.playerStats.inventory.push(item);
    return { success: true, action: 'don', item, pour: name, text: `Vous tendez ${the(item.name)} ${to(name)}.` };
  }

  const target = reach(session, intention.cible?.id || null, 'don');
  if (target.answer) return target.answer;
  const npcId = target.id;
  const npcName = nameOf('npc', npcId);

  if (npcId === KING && id === TONGUE) return audience(session);

  if (npcId === OFFERING?.npc && OFFERING.items.includes(id)) {
    if (!player.surLaBarque) return refuse('don', 'Elle flotte loin de la rive, hors de portée de votre main. Le ponton craque : une barque y attend.', ['Je monte dans la barque']);
    if (session.world.quests[OFFERING.quest]?.statut === 'terminee') return refuse('don', `${npcName} garde encore la première fleur contre son cœur.`);
    const item = removeItem(player, id);
    return { success: true, action: 'don', pnj: voice(npcId), item, quete: finishQuest(session, OFFERING.quest), text: OFFERING.texte };
  }
  if (npcId === BREW?.npc && id === BREW.ingredient) {
    if (player.distille) return refuse('don', '« Mes flammes bleues ne brûlent qu’une fois par voyageur. Garde ta fleur. »');
    advanceQuest(session, BREW.quest, 1);
    const choice = BREW.choix.find((c) => ctx.mentioned.includes(c));
    return choice ? brew(session, choice) : askBrew(session);
  }
  if (npcId === FORGE.npc && id === FORGE.needs) return require('./explore').interact(session, { cible: { kind: 'object', id: FORGE.object } });
  return refuse('don', `${npcName} referme doucement votre main sur ${the(nameOf('item', id))} : « Garde cela, tu en auras plus besoin que moi. »`);
}

/** Demander un objet ou un service. Pas de monnaie : la base n'en prévoit pas. */
function request(session, intention, ctx) {
  const { player } = session;
  const item = intention.objet?.id;
  const scene = sceneIds(session);
  const talkTo = scene.npcs.map((n) => `Je parle à ${the(nameOf('npc', n))}`);
  const seller = intention.cible?.kind === 'npc' ? intention.cible.id : scene.npcs.find((n) => !item || get('npc', n).sells.includes(item)) || scene.npcs[0];
  if (item && !scene.offered.includes(item)) {
    if (item === FORGE.item) return refuse('demande', 'Un tel ouvrage demande une forge, et un forgeron pour la mener.', [goTo(placeOfNpc(FORGE.npc))]);
    const keeper = scene.npcs.length ? `${nameOf('npc', scene.npcs[0])} n’a rien de tel à offrir.` : 'Personne ici ne peut vous l’offrir.';
    return refuse('demande', `${The(nameOf('item', item))} ne s’obtient pas sur simple demande. ${keeper}`, [...talkTo, 'Je regarde autour de moi']);
  }
  const target = reach(session, seller || null, 'demande');
  if (target.answer) return target.answer;
  const { sells } = get('npc', target.id);
  const wanted = item || (sells.length === 1 ? sells[0] : null);
  if (!wanted) {
    if (sells.length) return talk(session, { cible: { kind: 'npc', id: target.id } }, ctx);
    return refuse('demande', `${nameOf('npc', target.id)} n’a rien à vous fournir.`, talkTo);
  }
  if (has(player, wanted)) return refuse('demande', `Vous portez déjà ${the(nameOf('item', wanted))}.`);

  if (wanted === FORGE.item) return require('./explore').interact(session, { cible: { kind: 'object', id: FORGE.object } });
  if (BREW?.choix.includes(wanted)) {
    if (player.distille) return refuse('demande', '« Mes flammes bleues ne brûlent qu’une fois par voyageur. »');
    const start = advanceQuest(session, BREW.quest, 1);
    if (!has(player, BREW.ingredient)) {
      return refuse('demande', speech(get('npc', target.id).idle_lines[1]), [goTo(get('item', BREW.ingredient).place.place)], { quete: start });
    }
    return brew(session, wanted);
  }
  const given = addItem(player, wanted);
  return {
    success: true, action: 'demande', pnj: voice(target.id), items: [given],
    text: `${nameOf('npc', target.id)} noue quelques brins de chanvre et vous tend ${the(given.name)} : « Garde ta bourse, voyageur. Qu’il égaie ta route. »`,
  };
}

/** Réponse à une énigme ou à un choix en attente. */
function answer(session, intention, ctx) {
  const { player, world } = session;
  if (player.attente?.type === 'choix') {
    const choice = intention.objet?.id;
    if (!BREW.choix.includes(choice)) return askBrew(session);
    if (!has(player, BREW.ingredient)) {
      player.attente = null;
      return refuse('reponse', 'Il vous faut d’abord une Fleur de Lune Sombre.');
    }
    return brew(session, choice);
  }
  if (!sceneIds(session).riddle) return refuse('reponse', 'Personne n’attend de réponse de votre part.', ['Je regarde autour de moi']);

  // La réponse est cherchée dans la phrase du joueur, jamais dans celle de l'IA.
  const words = significant(ctx.message);
  if (!RIDDLE.reponses.some((r) => words.some((w) => similarity(w, r) >= 0.9))) {
    return {
      success: true, action: 'reponse', juste: false, pnj: voice(RIDDLE.npc), suggestions: [`Je parle à ${the(nameOf('npc', RIDDLE.npc))}`],
      text: 'La Dame du Lac secoue lentement la tête, et la brume se resserre : « Ce n’est pas mon nom, voyageur. Écoute mieux ce qui t’entoure. »',
    };
  }
  world.flags.push('enigme-resolue');
  const item = addItem(player, RIDDLE.recompense);
  return {
    success: true, action: 'reponse', juste: true, pnj: voice(RIDDLE.npc), items: [item], quete: advanceQuest(session, RIDDLE.quest, 1),
    text: `« Oui... tu connais mon nom. » Le mot glisse sur le lac comme un souffle. La surface se fend sans bruit, et une lame d’argent en émerge, offerte par une main pâle : ${item.name} est à vous. ${speech(get('npc', RIDDLE.npc).idle_lines[3])}`,
  };
}

module.exports = { talk, give, request, answer, guards };
