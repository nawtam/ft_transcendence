/**
 * Interpréteur local : comprend une phrase de joueur sans IA.
 *
 * Il sert de filet quand l'IA est en panne ou répond n'importe quoi, et de
 * second avis pour compléter une réponse à moitié comprise. Il ne décide de
 * rien : il propose une intention, que les règles acceptent ou refusent.
 */
const { findEntities, get, RULES } = require('./content');
const { normalize, tokenize, significant, distance, STOP_WORDS } = require('./text');
const { findZone, secretDestination } = require('./geography');

// L'ordre compte : à position égale, la première ligne l'emporte.
const VERBS = [
  ['repos', /^(repos\w*|dor(s|mir|mons)|sieste|camp(er|e|ons)|recuper(er|e) (des )?forces?|install(er|e|ons))$/],
  ['pouvoir', /^(capacite|pouvoir|sort|sortilege|benediction|beni(s|r)|rempart|discretement|discret|discrete|invoqu\w*|incant\w*|proteg(e|er|eons))$/],
  ['demande', /^(achet\w*|command(e|er|ons)|fabriqu\w*|distill\w*|prepar(e|er|es|ez)|troqu\w*|echang(e|er)|forger|forges|forgez|forgera|reclam\w*|marchand(e|er)|vend(re|s|ez))$/],
  ['attaque', /^(attaqu\w*|frapp\w*|combat(s|tre|tons)?|tu(e|er|ons|ez)|charg(e|er|eons)|pourfend\w*|assaill\w*|poignard\w*|transperc\w*|bless(e|er|ons)|affront\w*|batt(re|ons)|bats|terrass\w*|vainc\w*|vaincre|elimin\w*|assomm\w*|decapit\w*|agress\w*|massacr\w*|cogn\w*|abat(s|tre|tons)?|tranch(e|er)|gifl\w*|provoqu\w*)$/],
  ['don', /^(donn(e|er|ons|es|ez)|offr\w*|offer\w*|remet(s|tre|tons)?|rapport(e|er|ons)|apport(e|er|ons)|montr(e|er|ons)|present(e|er|ons)|tend(s|re|ons)|confi(e|er|ons)|livr(e|er|ons)|rends|rendre|brandi(s|r))$/],
  ['reponse', /^(repond(s|re|ons)?|reponse)$/],
  ['dialogue', /^(parl(e|er|ons|es|ez)|dis|dire|disons|demand(e|er|ons)|salu(e|er|ons)|discut\w*|interrog\w*|bavard\w*|convers\w*|questionn\w*|adress(e|er|ons)|appel(le|er|ons)|interpell\w*|remerci\w*|negoci\w*|persuad\w*|convainc\w*|suppli\w*|ecout(e|er|ons)|bonjour|salut|bonsoir|papot\w*|renseign\w*)$/],
  ['ramassage', /^(ramass\w*|rammass\w*|pren(ds|dre|ons|d)|cueill\w*|recup\w*|saisi\w*|attrap\w*|vol(e|er|ons)|empoch\w*|collect\w*|recolt\w*|emport\w*|arrach\w*)$/],
  ['interaction', /^(ouvr\w*|fouill\w*|embarqu\w*|debarqu\w*|ram(e|er|ons)|navigu\w*|action(ne|ner)|forc(e|er) |crochet\w*)$/],
  ['utilisation', /^(util(ise|iser|isons|ise)|boi(s|t|re)|buv\w*|aval(e|er|ons)|consomm\w*|mang(e|er|eons)|equip\w*|enfil\w*|port(er|ons)|appliqu\w*|endui\w*|enduire|vers(e|er|ons)|soign(e|er|ons)|gueri(s|r))$/],
  ['examen', /^(regard(e|er|ons|es)?|observ\w*|examin\w*|inspect\w*|scrut\w*|etudi\w*|contempl\w*|cherch(e|er|ons)|explor\w*|voir|vois|analys\w*|lis|lire|jett?e|epi(e|er)|surveill\w*)$/],
  ['deplacement', /^(all(er|ons|ez|e|ais)|vais|va|vas|rend(s|re|ons)|rejoin\w*|retourn\w*|march(e|er|ons)|avanc\w*|dirig\w*|entr(e|er|ons)|sor(s|t|tir|tons)|par(s|tir|tons)|mont(e|er|ons)|descend\w*|cour(s|t|ir|ons)?|fil(e|er|ons)|travers\w*|rentr\w*|revien\w*|revenir|continu\w*|fui(s|r|e)|fuyons|fonc(e|er)|voyag\w*|emprunt\w*|grimp\w*|approch\w*|quitt\w*|visit\w*|pass(e|er|ons)|suivre)$/],
];
const WANTS = VERBS.find(([type]) => type === 'demande')[1];
const INFINITIVE = /(er|ir|re|oir)$/;
const GOING = /^(vais|va|vas|allons|aller|allez)$/;
const FILLER = new Set(['essayer', 'tenter', 'alors', 'donc', 'maintenant', 'vite', 'doucement', 'ensuite']);

// Formes les plus écrites, pour rattraper une faute de frappe (« j'ataque », « je regrade »).
const COMMON_FORMS = ['attaquer', 'attaque', 'frapper', 'frappe', 'combattre', 'parler', 'parle', 'discuter', 'demander', 'demande', 'regarder', 'regarde',
  'observer', 'examiner', 'examine', 'chercher', 'prendre', 'prends', 'ramasser', 'ramasse', 'cueillir', 'cueille', 'recuperer', 'donner', 'donne',
  'offrir', 'offre', 'montrer', 'utiliser', 'utilise', 'boire', 'manger', 'fouiller', 'fouille', 'ouvrir', 'ouvre', 'embarquer', 'marcher', 'retourner',
  'retourne', 'rejoindre', 'entrer', 'sortir', 'partir', 'acheter', 'achete', 'fabriquer', 'distiller', 'preparer', 'reposer', 'repose', 'proteger'];

const QUESTION_START = /^(ou|comment|qui|quoi|quel|quelle|quels|quelles|combien|pourquoi|quand|est ce|c est quoi|c est qui|puis je|peux tu|pouvez vous|peut on|y a t il|explique|que (?!le |la |les )|qu )/;
const POSSIBLE = /\b(je peux|puis je|on peut|peut on|est ce que je|est il possible|ai je le droit)\b/;
const ASKING_SOMEONE = /\b(es|connais|sais|vends|penses|fais|crois|veux|as|peux|pourrais) tu\b|\b(etes|connaissez|savez|vendez|pensez|faites|voulez|avez|pouvez|pourriez) vous\b|\b(tu (es|connais|sais|vends|penses|crois|veux|as|peux|pourrais)|vous (etes|connaissez|savez|vendez|pensez|voulez|pouvez|pourriez))\b|\b(ton|ta|tes|votre|vos|toi)\b/;
const ASKING_GM = /\b(peux|pourrais|pouvez|pourriez) (tu |vous )?(me |nous )(dire|expliquer|rappeler|aider)\b/;
// « Tu peux me forger un bouclier ? » a la forme d'une question, mais c'est une commande.
const POLITE = /\b(peux|pourrais|veux|pouvez|pourriez|voulez) (tu|vous)\b|\b(tu|vous) (peux|pourrais|veux|pouvez|pourriez|voulez)\b|\b(puis je|je peux|je pourrais|possible de?) (avoir|recevoir|t |vous )?/;

// Entrer dans les eaux du lac est mortel : il faut que le joueur l'ait vraiment écrit.
const SWIM = /\b(nag(e|er|eons|eant)|plong(e|er|eons)|baign(e|er|ons)|(saut(e|er)|jett?e|jeter|entr(e|er|ons)|march(e|er|ons)|avanc(e|er|ons)|pos(e|er)|met(s|tre)|tremp(e|er)|descend(s|re)|travers(e|er|ons)) (\w+ ){0,5}?(dans|sur) (l |les |le |un |des )?(\w+ )?(eau|eaux|lac|flots?)|a la nage|travers(e|er|ons) (\w+ ){0,3}a pied)\b/;
const NOT_SWIM = /\b(barque|bateau|embarcation|sans|eviter?|ne|n)\b/;

const NEGATION = /\b(?:ne|n) (?:\w+ ){0,2}?(\w+) (?:pas|jamais|plus|rien)\b/;

function wantsToSwim(message) {
  const text = normalize(message);
  return SWIM.test(text) && !NOT_SWIM.test(text);
}

/** Première action de la phrase : « je vais parler au forgeron » → parler. */
function findVerb(words) {
  const hits = [];
  words.forEach((word, at) => {
    const before = words[at - 1];
    // « à la forge » est un lieu, « je forge » est une action.
    if (word === 'forge') {
      if (['je', 'j', 'me', 'te', 'faire', 'fais'].includes(before) || (at === 0 && words.length > 1)) hits.push({ type: 'demande', at, word });
    } else if (/^rend(s|re|ons)$/.test(word) && ['me', 'm', 'nous', 'se', 'te'].includes(before)) {
      hits.push({ type: 'deplacement', at, word });
    } else {
      const found = VERBS.find(([, pattern]) => pattern.test(word));
      if (found) hits.push({ type: found[0], at, word });
    }
  });
  if (hits.length === 0) {
    for (const [at, word] of words.entries()) {
      if (word.length < 5 || STOP_WORDS.has(word)) continue;
      const form = COMMON_FORMS.find((f) => distance(word, f, 1) <= 1);
      const found = form && VERBS.find(([, pattern]) => pattern.test(form));
      if (found) return { type: found[0], at, word: form };
    }
    return null;
  }
  // « Je vais » n'est qu'un futur quand un infinitif suit de près.
  let i = 0;
  while (hits[i + 1] && GOING.test(hits[i].word) && INFINITIVE.test(hits[i + 1].word)
    && words.slice(hits[i].at + 1, hits[i + 1].at).every((w) => STOP_WORDS.has(w) || FILLER.has(w))) i += 1;
  return hits[i];
}

function isQuestion(message) {
  const text = normalize(message).replace(/\?/g, ' ').trim();
  return /\?/.test(message) || QUESTION_START.test(`${text} `) || /\b(aller|partir|suis|rendre) ou$/.test(text);
}

/** Meilleure fiche parmi certains types, avec un avantage à ce qui est sous la main. */
function pick(entities, kinds, near = []) {
  return entities
    .filter((e) => kinds.includes(e.kind))
    .map((e) => ({ ...e, value: e.rank + (near.includes(e.id) ? 0.6 : 0) }))
    .sort((a, b) => b.value - a.value)[0] || null;
}

const ref = (entity) => (entity ? { kind: entity.kind, id: entity.id } : null);

/** De quoi parle une question posée au maître du jeu ? La réponse viendra des faits, pas de l'IA. */
function questionTopic(message, scene, hint = null) {
  const text = normalize(message).replace(/\?/g, ' ').replace(/ +/g, ' ').trim();
  const entities = findEntities(message);
  if (hint && !entities.some((e) => e.id === hint.id)) entities.push({ ...hint, rank: 0.5 });
  const place = pick(entities, ['place']);
  const being = pick(entities, ['npc', 'monster'], [...scene.npcs, ...scene.enemies]);
  const thing = pick(entities, ['item', 'object', 'character'], [...scene.inventory, ...scene.items, ...scene.objects]);
  const going = /\b(aller|rejoindre|rendre|route|chemin|acceder|entrer|atteindre|partir|retourner|sortir)\b/.test(text);
  if (/\b(vaincre|battre|tuer|combattre|affronter|eliminer|terrasser|abattre|blesser|faiblesse|point faible|vulnerable)\b/.test(text)) {
    return { sujet: 'vaincre', cible: ref(pick(entities, ['monster'], scene.enemies) || being) || { kind: 'monster', id: scene.enemies[0] || 'dragon' } };
  }
  if (/\b(faire maintenant|que faire|dois je faire|je dois (faire|aller)|doit on faire|faut il faire|objectif|but|mission|quete|quetes|la suite)\b/.test(text)) return { sujet: 'objectif' };
  if (place && (going || /\b(ou (est|se trouve|sont)|trouver)\b/.test(text))) return { sujet: 'itineraire', cible: ref(place) };
  if (being && /\b(ou (est|se trouve|sont)|trouver|rejoindre|voir)\b/.test(text)) return { sujet: 'itineraire', cible: ref(being) };
  if (thing && /\b(ou (est|se trouve|sont|puis je|je peux)|trouver|obtenir|avoir|procurer|recuperer|ouvrir)\b/.test(text)) return { sujet: 'obtenir', cible: ref(thing) };
  if (!place && (/\b(aller|partir|sorties?|issues?|chemins?|direction|destinations?|lieux|endroits?|me rendre)\b/.test(text))) return { sujet: 'sorties' };
  if (/\b(ou (suis je|je suis|sommes nous|on est|est on)|quel (lieu|endroit))\b/.test(text)) return { sujet: 'lieu' };
  if (/\b(inventaire|sac|besace|qu est ce que j ai|que possede je|equipement|mes objets|je porte)\b/.test(text)) return { sujet: 'inventaire' };
  if (/\b(pv|points? de vie|sante|ma vie|blesse|comment je vais|pa|points? d action)\b/.test(text)) return { sujet: 'etat' };
  if (/\b(que puis je|puis je faire|je peux faire|peut on faire|quelles actions?|actions? possibles?|aide|comment (on )?joue(r)?)\b/.test(text)) return { sujet: 'aide' };
  if (being || thing || place) return { sujet: 'fiche', cible: ref(being || thing || place) };
  if (/\b(qui (est|y a)|quelqu un|personne|y a t il|qu y a t il|que vois je|il y a quoi)\b/.test(text)) return { sujet: 'lieu' };
  return { sujet: 'savoir' };
}

/**
 * @param scene identifiants présents : { place, exits, npcs, enemies, items, objects, inventory, allies, riddle, pending }
 * @returns {{ type, cible, objet, intention, confiance, question? }}
 */
function interpretLocally(message, scene) {
  const text = normalize(message).replace(/\?/g, ' ').replace(/ +/g, ' ').trim();
  const words = tokenize(message);
  const entities = findEntities(message);
  const verb = findVerb(words);
  const asking = isQuestion(message);
  const result = (type, confiance, extra = {}) => ({ type, cible: null, objet: null, intention: message.slice(0, 160), confiance, ...extra });
  const place = pick(entities, ['place'], scene.exits);
  const npc = pick(entities, ['npc'], scene.npcs);
  const monster = pick(entities, ['monster'], scene.enemies);
  const object = pick(entities, ['object'], scene.objects);
  const mine = pick(entities, ['item'], scene.inventory);
  const onGround = pick(entities, ['item'], [...scene.items, ...scene.offered]);
  const ally = pick(entities, ['character'], scene.allies);

  // 1. Une question vient d'être posée au joueur : sa réponse peut tenir en un mot.
  if (scene.pending?.type === 'choix') {
    const choice = pick(entities, ['item'], scene.pending.options);
    if (choice && scene.pending.options.includes(choice.id)) return result('reponse', 0.95, { objet: ref(choice) });
  }
  if (scene.pending?.type === 'confirmer') {
    if (/^(oui|ouais|absolument|vraiment|je confirme|bien sur|vas y|certain|sur)\b/.test(text)) return result('reponse', 0.95, { accord: true });
    if (/^(non|jamais|surtout pas|pas du tout|arrete|annule)\b/.test(text)) return result('reponse', 0.95, { accord: false });
  }
  if (scene.pending?.type === 'preciser' && !verb) {
    const choice = pick(entities, ['monster', 'npc', 'place', 'item', 'object'], scene.pending.options);
    if (choice) return result(scene.pending.action, 0.9, { [scene.pending.champ]: ref(choice) });
  }
  if (scene.riddle && !asking && (!verb || ['dialogue', 'reponse'].includes(verb.type))) {
    const known = (RULES.enigme?.reponses || []).some((r) => words.includes(r));
    if (known || verb?.type === 'reponse' || /^(c est|tu es|vous etes|je pense|je crois|je dirais|un |une |le |la |l )/.test(`${text} `)) return result('reponse', 0.95);
  }
  if (verb?.type === 'reponse') return result('reponse', 0.8);

  // 2. Un refus explicite n'est pas une action (« je n'attaque pas »).
  const denied = NEGATION.exec(text)?.[1];
  if (denied && verb && !asking && words[verb.at] === denied) return result('ambigu', 0.8, { question: 'Entendu, vous vous en abstenez. Que faites-vous à la place ?' });

  // 3. Questions : à quelqu'un de présent, ou au maître du jeu.
  if (asking) {
    const order = words.some((w) => WANTS.test(w)) || (onGround && /\b(donner|donne|avoir|filer)\b/.test(text));
    if (scene.npcs.length && order && POLITE.test(text)) return result('demande', 0.9, { objet: ref(onGround), cible: ref(npc) });
    if (scene.npcs.length && ASKING_SOMEONE.test(text) && !ASKING_GM.test(text)) {
      return result('dialogue', 0.8, { cible: { kind: 'npc', id: npc && scene.npcs.includes(npc.id) ? npc.id : scene.npcs[0] } });
    }
    if (verb?.type === 'dialogue' && npc) return result('dialogue', 0.85, { cible: ref(npc) });
    const topic = questionTopic(message, scene);
    if (['fiche', 'savoir'].includes(topic.sujet) && POSSIBLE.test(text) && verb && verb.type !== 'deplacement') {
      return result('question', 0.8, { sujet: 'possible', cible: ref(npc || monster || object || onGround || place) });
    }
    return result('question', topic.sujet === 'savoir' ? 0.5 : 0.9, topic);
  }

  // 4. Nager : seulement là où il y a de l'eau, et seulement si c'est écrit.
  if (wantsToSwim(message) && scene.water) return result('deplacement', 0.95, { nage: true });

  if (/\b(donne|donnez|file|passe|accorde|offre) (moi|nous)\b/.test(text)) {
    return result('demande', 0.9, { objet: ref(onGround), cible: ref(npc || (scene.npcs.length === 1 ? { kind: 'npc', id: scene.npcs[0] } : null)) });
  }

  if (/\b(perdu|perdue|egare|egaree)\b/.test(text)) return result('question', 0.8, { sujet: 'lieu' });
  // « J'utilise ma capacité » : le mot compte plus que le verbe.
  if (scene.ability.some((name) => text.includes(normalize(name))) || (verb?.type === 'utilisation' && /\b(pouvoir|capacite|don special|talent)\b/.test(text))) {
    return result('pouvoir', 0.9, { cible: ref(ally) });
  }
  if (!verb && onGround && /\b(besoin|faut|voudrais|veux|souhaite|aimerais)\b/.test(text)) return result('demande', 0.85, { objet: ref(onGround), cible: ref(npc) });

  switch (verb?.type) {
    case 'repos': return result('repos', 0.9);
    case 'pouvoir': return result('pouvoir', 0.9, { cible: ref(ally) });
    case 'demande': return result('demande', 0.9, { objet: ref(onGround), cible: ref(npc) });
    case 'attaque': {
      const target = pick(entities, ['monster', 'npc'], [...scene.enemies, ...scene.npcs]);
      return result('attaque', target ? 0.95 : 0.8, { cible: ref(target), objet: ref(mine) });
    }
    case 'don': {
      const to = npc || ally;
      return result('don', mine ? 0.95 : 0.7, { objet: ref(mine), cible: ref(to) });
    }
    case 'dialogue':
      // « Je demande à Garrick de forger un bouclier » : c'est l'objet qui compte.
      if (onGround && words.some((w) => WANTS.test(w))) return result('demande', 0.9, { objet: ref(onGround), cible: ref(npc) });
      if (!npc && ally) return result('autre', 0.8);
      return result('dialogue', npc ? 0.95 : 0.8, { cible: ref(npc), objet: ref(mine) });
    case 'interaction':
      // « Fouiller les ruines » depuis le village : il faut d'abord s'y rendre.
      if (place && place.id !== scene.place && (!object || !scene.objects.includes(object.id) || place.rank >= object.rank)) return result('deplacement', 0.9, { cible: ref(place) });
      if (object) return result('interaction', 0.95, { cible: ref(object) });
      if (verb.word.startsWith('embarqu') || verb.word.startsWith('ram') || verb.word.startsWith('navigu') || verb.word.startsWith('debarqu')) return result('interaction', 0.9, { cible: { kind: 'object', id: RULES.enigme?.object } });
      return scene.objects.length === 1 && /fouill|ouvr/.test(verb.word)
        ? result('interaction', 0.8, { cible: { kind: 'object', id: scene.objects[0] } })
        : result('examen', 0.8, { cible: ref(place) });
    case 'utilisation': {
      if (object && !mine) return result('interaction', 0.9, { cible: ref(object) });
      if (!mine && /^(soign|gueri)/.test(verb.word)) return result('utilisation', 0.8, { objet: { kind: 'item', id: 'potion-soin' }, cible: ref(ally), soin: true });
      return result('utilisation', mine ? 0.95 : 0.7, { objet: ref(mine), cible: ref(ally || monster) });
    }
    case 'ramassage': {
      const wayWords = /\b(route|chemin|sentier|direction|passage)\b/.test(text);
      if (wayWords && (place || secretDestination(scene.place, message))) break;
      if (object && (!onGround || object.rank > onGround.rank)) return result('interaction', 0.9, { cible: ref(object) });
      return result('ramassage', onGround ? 0.95 : 0.6, { objet: ref(onGround) });
    }
    case 'examen': {
      // « Voir » quelqu'un qui est ailleurs, ou un lieu voisin, c'est y aller.
      if (/^(voir|vois|explor)/.test(verb.word)) {
        if (npc && !scene.npcs.includes(npc.id)) return result('deplacement', 0.85, { cible: { kind: 'place', id: get('npc', npc.id).place.place } });
        if (npc) return result('dialogue', 0.8, { cible: ref(npc) });
        if (place && place.id !== scene.place) return result('deplacement', 0.85, { cible: ref(place) });
      }
      const zone = findZone(scene.place, message);
      return result('examen', 0.9, { cible: ref(object || monster || npc || mine || onGround || (place?.id === scene.place ? place : null)), zone: zone?.name });
    }
    default:
  }

  if (verb) { // déplacement, ou « prendre la route de »
    const secret = secretDestination(scene.place, message);
    if (secret) return result('deplacement', 0.95, { cible: { kind: 'place', id: secret }, secret: true });
    if (object && /^(mont|travers|emprunt|entr|descend|quitt|sor)/.test(verb.word)) return result('interaction', 0.95, { cible: ref(object), quitter: /^(descend|quitt|sor)/.test(verb.word) });
    if (/^travers/.test(verb.word) && place?.id === scene.place && scene.objects.includes(RULES.enigme?.object)) return result('interaction', 0.8, { cible: { kind: 'object', id: RULES.enigme.object } });
    if (npc && (!place || npc.rank > place.rank)) {
      return scene.npcs.includes(npc.id) ? result('dialogue', 0.8, { cible: ref(npc) }) : result('deplacement', 0.85, { cible: { kind: 'place', id: get('npc', npc.id).place.place } });
    }
    if (monster && !place) {
      const spot = get('monster', monster.id).place[0].place;
      return scene.enemies.includes(monster.id) ? result('examen', 0.6, { cible: ref(monster) }) : result('deplacement', 0.8, { cible: { kind: 'place', id: spot } });
    }
    if (place) return result('deplacement', 0.95, { cible: ref(place) });
    if (verb.type === 'deplacement' && significant(message).length <= 2) return result('deplacement', 0.7);
    if (GOING.test(verb.word) && words.length > 3) return result('deplacement', 0.5, { inconnu: true });
  }

  // 5. Aucun verbe connu : un nom seul suffit souvent à comprendre.
  if (place && place.id !== scene.place && /\b(vers|jusqu|direction|chez|a la|au|aux)\b/.test(text)) return result('deplacement', 0.75, { cible: ref(place) });
  if (words.length <= 5) {
    if (place) return place.id === scene.place ? result('examen', 0.6) : result('deplacement', 0.6, { cible: ref(place) });
    if (npc) return result('dialogue', 0.6, { cible: ref(npc) });
    if (object) return result('interaction', 0.6, { cible: ref(object) });
    if (mine && scene.inventory.includes(mine.id)) return result('utilisation', 0.6, { objet: ref(mine) });
    if (onGround && [...scene.items, ...scene.offered].includes(onGround.id)) return result('ramassage', 0.6, { objet: ref(onGround) });
    if (onGround) return result('question', 0.6, { sujet: 'fiche', cible: ref(onGround) });
  }
  if (/^(je|j|on|nous) /.test(text) && significant(message).length >= 2) return result('autre', 0.6);
  return result('ambigu', 0.4);
}

module.exports = { interpretLocally, wantsToSwim, questionTopic };
