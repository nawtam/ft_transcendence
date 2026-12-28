/** Aiguille une intention vers la règle qui la juge, après contrôle des points d'action. */
const { findEntities } = require('../content');
const { checkEnd } = require('../quests');
const { getSession } = require('../sessionStore');
const { refuse, ask } = require('./helpers');
const { move } = require('./move');
const { examine, pickup, interact, rest } = require('./explore');
const { talk, give, request, answer } = require('./social');
const { attack, use, ability } = require('./fight');
const { question, ideas } = require('./questions');

const PA_COST = {
  deplacement: 1, examen: 1, ramassage: 1, utilisation: 1, attaque: 2, dialogue: 1, don: 1, demande: 1,
  interaction: 1, pouvoir: 1, repos: 2, reponse: 0, question: 0, autre: 0, ambigu: 0,
};

/** Geste sans effet sur la partie : on le raconte, mais rien n'est gagné ni perdu. */
const freeform = (session) => ({
  success: true, action: 'autre', sans_effet: true, suggestions: ideas(session),
  text: 'Le geste est vôtre, mais il ne change rien au cours des choses : la brume, les pierres et les gens de Lancélion restent à leur place.',
});

const unclear = (session, intention) =>
  ask(intention.question || 'Vos mots se perdent dans le vent. Dites ce que fait votre personnage, ou posez une question.', ideas(session));

const RULES_OF = {
  deplacement: move, examen: examine, ramassage: pickup, interaction: interact, repos: rest,
  dialogue: talk, don: give, demande: request, reponse: answer,
  attaque: attack, utilisation: use, pouvoir: ability, question, autre: freeform, ambigu: unclear,
};

/**
 * Applique une intention. Renvoie un résultat officiel :
 * { success, action, cost, text (récit de secours), suggestions, ... } ou { type: 'clarification' }.
 */
function applyIntention(session, intention, { availablePa = Infinity, message = '' } = {}) {
  const { player, world } = session;
  if (world.fin) return refuse(intention.type, 'Cette histoire est terminée.');
  if (player.mort) return refuse(intention.type, 'Votre personnage est tombé. Vous pouvez suivre le récit, mais plus agir.');

  let wanted = intention;
  const pending = player.attente;
  const answering = intention.type === 'reponse';
  // Un choix en attente survit à une question, pas à une autre action.
  if (!answering && !['question', 'ambigu'].includes(intention.type)) player.attente = null;
  if (answering && pending?.type === 'confirmer') {
    player.attente = null;
    if (!intention.accord) return ask('Vous baissez la main. Personne n’a rien remarqué.', ideas(session));
    wanted = { ...pending.intention, confirme: true };
  }

  const cost = PA_COST[wanted.type] ?? 1;
  if (cost > availablePa) {
    player.attente = pending;
    return refuse(wanted.type, `Il vous faut ${cost} PA pour cette action, il vous en reste ${availablePa}.`, ['Où puis-je aller ?']);
  }

  const result = RULES_OF[wanted.type](session, wanted, { availablePa, message, mentioned: findEntities(message).map((e) => e.id) });
  if (result.type === 'clarification') return result;
  result.cost = result.success ? result.cost ?? cost : 0;
  if (result.success) {
    const fin = checkEnd(getSession(session.gameId, session.userId));
    if (fin) result.fin = fin;
  }
  return result;
}

module.exports = { applyIntention, PA_COST };
