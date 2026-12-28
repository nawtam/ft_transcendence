/**
 * Une action en trois temps :
 *   1. comprendre   l'IA (et l'interpréteur local) traduit la phrase en intention
 *   2. juger        les règles l'acceptent ou la refusent et changent l'état
 *   3. raconter     l'IA met le résultat officiel en récit
 * L'état de la partie ne change qu'à l'étape 2, jamais à cause d'un texte.
 */
const { narrate } = require('../ia/client');
const { getSession, persistAll } = require('./sessionStore');
const { get } = require('./content');
const { understand } = require('./intention');
const { applyIntention } = require('./actions');
const { MAX_NARRATION } = require('../security/validate');

const IDLE_LIMIT_S = 300;
const FACTS_KEPT = 20;
const HISTORY_KEPT = 40;

/**
 * Résumé d'une action pour la mémoire du monde.
 *
 * Cette mémoire est recopiée dans les consignes de l'IA aux tours de TOUS les
 * joueurs. On n'y met donc que des faits vérifiés par le jeu, jamais la phrase
 * tapée par le joueur : sinon une fausse consigne glissée dans une action
 * s'appliquerait aux autres.
 */
function describeFact(player, result) {
  const who = get('character', player.personnageId)?.name || 'Un aventurier';
  const item = typeof result.item === 'string' ? result.item : result.item?.name;
  const detail = [result.destination_name, result.target, result.pnj?.nom, result.objet, item, ...(result.items || []).map((i) => i.name)].filter(Boolean);
  return `${who} : ${result.action}${detail.length ? ` ${detail.join(', ')}` : ''}${result.outcome ? ` (${result.outcome})` : ''}`;
}

/** Réponse de l'IA : toujours du texte, jamais plus long que prévu. */
const narrationText = (value) => (typeof value === 'string' ? value.trim().slice(0, MAX_NARRATION) : '');

/** Ce que le conteur reçoit : les faits utiles au récit, sans pistes ni coulisses. */
function factsFor(result) {
  const { text, suggestions, cost, rounds, ...facts } = result;
  return { ...facts, recit_de_secours: text };
}

/** Temps de jeu réel : une longue pause ne compte pas. */
function countTime(world) {
  const now = Date.now();
  if (world.derniereAction) world.secondes += Math.min(IDLE_LIMIT_S, Math.round((now - world.derniereAction) / 1000));
  world.derniereAction = now;
}

const keepLast = (list, max) => list.length > max && list.splice(0, list.length - max);

/**
 * Le récit. Si le conteur est en panne, l'action reste acquise et le texte de
 * secours, tiré des fiches de la base, prend le relais. Les réponses du maître du
 * jeu sont des faits exacts (chemins, coûts) : on ne les fait pas reformuler.
 */
async function tell(session, message, result) {
  if (result.action === 'question') return result.text;
  const { player, gameId } = session;
  try {
    const place = get('place', player.playerStats.location);
    const answer = await narrate({
      user_message: message,
      messages_history: player.messagesHistory.slice(-8),
      universe_context: 'Médiéval fantastique sombre',
      scene: { lieu: place.name, ambiance: place.ambiance, pnj: result.pnj || null },
      game_result: factsFor(result),
    });
    return narrationText(answer?.narrator_message) || result.text;
  } catch (err) {
    console.error('narrate failed', gameId, err.message);
    return result.text;
  }
}

async function handleTurn(message, userId, gameId, { availablePa = Infinity } = {}) {
  const intention = await understand(getSession(gameId, userId), message);

  // Relu après l'appel à l'IA : l'état a pu bouger pendant l'attente.
  const session = getSession(gameId, userId);
  const { player, world } = session;
  const result = applyIntention(session, intention, { availablePa, message });
  countTime(world);

  if (result.type === 'clarification' || !result.success) {
    persistAll(gameId);
    if (result.type === 'clarification') return { ...result, intention };
    return { type: 'narration', text: result.error || 'Action impossible.', intention, game_result: result, suggestions: result.suggestions, cost: 0, quete: result.quete || null };
  }

  if (!['question', 'autre'].includes(result.action)) {
    world.recentEvents.push({ fact: describeFact(player, result) });
    keepLast(world.recentEvents, FACTS_KEPT);
  }
  persistAll(gameId);

  const text = await tell(session, message, result);
  player.messagesHistory.push({ role: 'user', content: message }, { role: 'assistant', content: text });
  keepLast(player.messagesHistory, HISTORY_KEPT);
  persistAll(gameId);

  return { type: 'narration', text, intention, game_result: result, suggestions: result.suggestions || [], cost: result.cost, quete: result.quete || null, fin: result.fin || null };
}

module.exports = { handleTurn };
