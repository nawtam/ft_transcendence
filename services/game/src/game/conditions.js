/**
 * Conditions écrites dans les fiches (« foret_sombre_traversee || quete_dame_du_lac_terminee »).
 *
 * Grammaire volontairement minuscule : noms, ||, && et !. Rien n'est exécuté,
 * chaque nom est cherché dans l'état de la partie.
 */
const { WORLD } = require('./content');

const slug = (name) => name.replace(/_/g, '-');
const holds = (member, itemId) => member.player.playerStats.inventory.some((i) => i.id === itemId);

/** Quelqu'un de vivant, présent avec le joueur (ou lui-même), possède l'objet. */
function groupHolds(session, itemId) {
  return holds({ player: session.player }, itemId) || session.allies.some((ally) => holds(ally, itemId));
}

const LOCAL = {
  passage_condamne: () => false,
  sur_la_barque: (s) => Boolean(s.player.surLaBarque),
  excalibur_remise: (s) => s.world.flags.includes('enigme-resolue'),
};

function check(name, session) {
  if (LOCAL[name]) return LOCAL[name](session);
  let m = /^(.+)_traversee$/.exec(name);
  if (m) {
    const place = slug(m[1]);
    // Traversé, ou plus personne pour barrer la route au joueur qui s'y trouve.
    return session.world.flags.includes(`traverse:${place}`)
      || (session.place === place && (session.room.room_enemies.length === 0 || Boolean(session.player.effets.discretion)));
  }
  m = /^quete_(.+)_terminee$/.exec(name);
  if (m) {
    const quest = Object.keys(WORLD.quests).find((id) => id.includes(slug(m[1])));
    return session.world.quests[quest]?.statut === 'terminee';
  }
  m = /^(.+)_possedee?$/.exec(name);
  if (m) return groupHolds(session, slug(m[1]));
  console.warn('condition inconnue', name);
  return false;
}

const term = (text, session) => (text.startsWith('!') ? !check(text.slice(1).trim(), session) : check(text, session));

function evaluate(expression, session) {
  const source = String(expression || '').trim();
  if (!source) return true;
  return source.split('||').some((any) => any.split('&&').every((all) => term(all.trim(), session)));
}

module.exports = { evaluate, groupHolds };
