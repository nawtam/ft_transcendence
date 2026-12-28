/** Quêtes, objectif de la partie, victoire et défaite. Tout est calculé par le code. */
const { WORLD, OBJECTIVE, nameOf } = require('./content');

const PREPARATION = ['excalibur', 'bouclier-valyrien', 'poison-dragon'];

// Les étapes écrites pour le maître du jeu contiennent la solution entre parenthèses.
const withoutSpoilers = (text) => text.replace(/\s*\([^)]*\)/g, '').trim();

function questState(world, id) {
  world.quests[id] ??= { statut: 'inconnue', etape: 0 };
  return world.quests[id];
}

/** Fait avancer une quête jusqu'à une étape. Renvoie la nouvelle, ou null si rien ne change. */
function advanceQuest(session, id, step) {
  const quest = WORLD.quests[id];
  const state = questState(session.world, id);
  if (!quest || ['terminee', 'echouee'].includes(state.statut)) return null;
  if (state.statut === 'active' && state.etape >= step) return null;
  const started = state.statut === 'inconnue';
  Object.assign(state, { statut: 'active', etape: step });
  return { id, nom: quest.name, statut: started ? 'commencee' : 'avancee' };
}

function finishQuest(session, id) {
  const quest = WORLD.quests[id];
  const state = questState(session.world, id);
  if (!quest || ['terminee', 'echouee'].includes(state.statut)) return null;
  Object.assign(state, { statut: 'terminee', etape: quest.steps.length });
  for (const member of session.party) member.player.xp += quest.reward.xp;
  return { id, nom: quest.name, statut: 'terminee', xp: quest.reward.xp };
}

/** Un PNJ devient hostile : ses quêtes échouent, et leur conséquence vient de la base. */
function failQuestsOf(session, npcId) {
  const failed = [];
  for (const [id, quest] of Object.entries(WORLD.quests)) {
    if (!quest.steps.some((s) => s.target_npc === npcId)) continue;
    const state = questState(session.world, id);
    if (['terminee', 'echouee'].includes(state.statut)) continue;
    state.statut = 'echouee';
    failed.push({ id, nom: quest.name, statut: 'echouee', texte: quest.fail_consequence.description });
  }
  return failed;
}

const partyHolds = (session, itemId) => session.party.some((m) => m.player.playerStats.inventory.some((i) => i.id === itemId));

/** Met à jour les étapes de l'objectif. */
function refreshObjective(session) {
  const done = new Set(session.world.objectif.etapes);
  if (PREPARATION.some((id) => partyHolds(session, id)) || session.world.flags.includes('vaincu:dragon')) done.add(1);
  if (session.world.flags.includes('vaincu:dragon') && partyHolds(session, 'langue-dragon')) done.add(2);
  session.world.objectif.etapes = [...done].sort();
}

/** Étape en cours de l'objectif et des quêtes, en texte montrable au joueur. */
function activeSteps(session) {
  const steps = [];
  const next = OBJECTIVE?.steps.find((s) => !session.world.objectif.etapes.includes(s.order));
  if (next) steps.push({ quete: OBJECTIVE.name, texte: next.objective, indices: next.indices, facultatif: Boolean(next.optional) });
  for (const [id, state] of Object.entries(session.world.quests)) {
    if (state.statut !== 'active') continue;
    const quest = WORLD.quests[id];
    const step = quest.steps[state.etape] || quest.steps.at(-1);
    // Une étape secrète ne s'affiche jamais avant d'être accomplie.
    if (/secret/i.test(step.objective)) continue;
    steps.push({ quete: quest.name, texte: withoutSpoilers(step.objective), indices: '', facultatif: true });
  }
  return steps;
}

/** Journal complet affiché au joueur. */
function journal(session) {
  return {
    objectif: OBJECTIVE && {
      nom: OBJECTIVE.name,
      description: OBJECTIVE.description,
      xp: OBJECTIVE.reward.xp,
      etapes: OBJECTIVE.steps.map((s) => ({ texte: s.objective, indices: s.indices, facultatif: Boolean(s.optional), faite: session.world.objectif.etapes.includes(s.order) })),
    },
    quetes: Object.entries(session.world.quests).filter(([, s]) => s.statut !== 'inconnue').map(([id, state]) => ({
      id,
      nom: WORLD.quests[id].name,
      statut: state.statut,
      xp: WORLD.quests[id].reward.xp,
      etapes: WORLD.quests[id].steps.map((s, i) => ({
        texte: /secret/i.test(s.objective) && state.statut !== 'terminee' ? null : withoutSpoilers(s.objective),
        faite: state.statut === 'terminee' || i < state.etape,
      })).filter((s) => s.texte),
    })),
  };
}

// --- Fin de partie -------------------------------------------------------------

function win(session) {
  if (session.world.fin || !OBJECTIVE) return;
  session.world.objectif.etapes = OBJECTIVE.steps.map((s) => s.order);
  // « Chacun pour soi » : seul celui qui apporte la langue au roi l'emporte.
  const winners = session.party.filter((m) => session.world.mode !== 'chacunPourSoi' || m.userId === session.userId);
  for (const member of winners) member.player.xp += OBJECTIVE.reward.xp;
  session.world.fin = { resultat: 'victoire', texte: OBJECTIVE.victory_text, par: session.userId, gagnants: winners.map((m) => m.userId), le: new Date().toISOString() };
}

function lose(session, cause = '') {
  if (session.world.fin || !OBJECTIVE) return;
  session.world.fin = { resultat: 'defaite', gagnants: [], texte: OBJECTIVE.fail_consequence.description, cause, le: new Date().toISOString() };
}

/** À appeler après chaque action : la partie est-elle finie ? */
function checkEnd(session) {
  refreshObjective(session);
  if (session.world.fin) return session.world.fin;
  if (session.party.length && session.party.every((m) => m.player.mort)) {
    lose(session, session.player.mort ? session.player.mort.cause : 'Plus aucun héros ne tient debout.');
  } else {
    const giver = OBJECTIVE?.steps.at(-1)?.target_npc;
    if (giver && session.world.npcs[giver]?.hostile) lose(session, `${nameOf('npc', giver)} ne recevra plus personne.`);
  }
  return session.world.fin;
}

module.exports = { advanceQuest, finishQuest, failQuestsOf, refreshObjective, activeSteps, journal, win, lose, checkEnd, partyHolds };
