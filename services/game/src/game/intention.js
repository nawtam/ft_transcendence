/**
 * Comprendre le joueur : l'IA propose, l'interpréteur local complète ou remplace.
 *
 * La réponse de l'IA est traitée comme une donnée douteuse : type inconnu, champ
 * manquant ou nom introuvable, et elle est écartée. Elle ne contient de toute
 * façon qu'un souhait (type, cible, objet) : ce sont les règles qui décident.
 */
const { interpret } = require('../ia/client');
const { get, findEntities } = require('./content');
const { cleanText } = require('../security/validate');
const { interpretLocally, questionTopic } = require('./interpreter');
const { sceneIds, aiContext } = require('./context');

const TYPES = ['deplacement', 'examen', 'ramassage', 'utilisation', 'attaque', 'dialogue', 'don', 'demande',
  'interaction', 'pouvoir', 'repos', 'reponse', 'question', 'autre', 'ambigu'];
const MAX_NAME = 80;
const HISTORY_FOR_AI = 12;

// Sans ces champs, l'intention ne mène à rien.
const NEEDED = { deplacement: 'cible', ramassage: 'objet', utilisation: 'objet', don: 'objet', interaction: 'cible' };
const KINDS = {
  deplacement: ['place', 'npc'], examen: ['place', 'npc', 'monster', 'object', 'item'], attaque: ['monster', 'npc'], dialogue: ['npc'],
  don: ['npc', 'character'], demande: ['npc'], interaction: ['object'], utilisation: ['character', 'npc', 'monster'], pouvoir: ['character'],
};

/** Vérifie la forme de la réponse de l'IA. null = réponse à jeter. */
function cleanIntention(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !TYPES.includes(raw.type)) return null;
  const clean = { type: raw.type };
  for (const [field, max] of [['cible', MAX_NAME], ['objet', MAX_NAME], ['intention', 200], ['question', 200]]) {
    const value = raw[field];
    if (value === null || value === undefined || value === '') clean[field] = null;
    else if (typeof value !== 'string') return null;
    else clean[field] = cleanText(value.slice(0, max), max);
  }
  return clean;
}

function toEntity(name, kinds, near) {
  if (!name) return null;
  for (const kind of kinds) if (get(kind, name)) return { kind, id: name };
  const found = findEntities(name, { kinds }).sort((a, b) => b.rank + (near.includes(b.id) ? 0.5 : 0) - a.rank - (near.includes(a.id) ? 0.5 : 0))[0];
  return found ? { kind: found.kind, id: found.id } : null;
}

/** Remplace les noms donnés par l'IA par de vraies fiches. */
function resolveAi(ai, scene, message) {
  const near = [...scene.npcs, ...scene.enemies, ...scene.items, ...scene.objects, ...scene.inventory, ...scene.offered, ...scene.exits];
  let cible = toEntity(ai.cible, KINDS[ai.type] || ['place', 'npc', 'monster', 'object', 'item'], near);
  const objet = toEntity(ai.objet, ['item'], near);
  if (ai.type === 'deplacement' && cible?.kind === 'npc') cible = { kind: 'place', id: get('npc', cible.id).place.place };
  const extra = ai.type === 'question' ? questionTopic(message, scene, cible) : {};
  return { type: ai.type, cible, objet, intention: ai.intention || message.slice(0, 160), question: ai.question, confiance: 0.85, source: 'ia', ...extra };
}

/** Garde la meilleure des deux lectures. */
function choose(ai, local) {
  if (!ai) return local;
  // Le lac tue : seule la phrase du joueur compte, jamais une interprétation.
  if (local.nage) return local;
  if (ai.type === local.type) return { ...local, ...Object.fromEntries(Object.entries(ai).filter(([, v]) => v)) };
  if (ai.type === 'ambigu' && local.confiance >= 0.8) return local;
  const needed = NEEDED[ai.type];
  if (needed && !ai[needed] && local.confiance >= 0.8) return local;
  return ai;
}

async function understand(session, message) {
  const scene = sceneIds(session);
  const local = { ...interpretLocally(message, scene), source: 'local' };
  let ai = null;
  try {
    const answer = await interpret({
      user_message: message,
      messages_history: session.player.messagesHistory.slice(-HISTORY_FOR_AI),
      universe_context: 'Médiéval fantastique sombre',
      scene: aiContext(session),
      recent_events: session.world.recentEvents.slice(-6),
    });
    const clean = cleanIntention(answer?.intention);
    if (clean) ai = resolveAi(clean, scene, message);
    else if (answer?.intention) console.warn('intention illisible, interpréteur local utilisé');
  } catch (err) {
    console.error('interpret failed', session.gameId, err.message);
  }
  return choose(ai, local);
}

module.exports = { TYPES, cleanIntention, resolveAi, choose, understand };
