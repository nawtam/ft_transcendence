/** Ce que le site reçoit pour afficher la partie. Aucune donnée secrète n'y figure. */
const { WORLD, get, nameOf, placeName, CLASS_LABELS } = require('./content');
const { getSession, getWorld, getActiveParty } = require('./sessionStore');
const { publicScene } = require('./context');
const { journal } = require('./quests');
const { attackStat, chooseWeapon, defenseOf } = require('./combat');

function itemView({ id, name, type }) {
  const sheet = get('item', id);
  return {
    id, name, type,
    description: sheet?.description || 'Une lame simple et fiable, compagne de tout aventurier.',
    asset: sheet?.asset || '',
    usable: type === 'consommable',
    effets: sheet?.effects || {},
  };
}

function characterSheet(session) {
  const { player, stats, world } = session;
  const sheet = get('character', player.personnageId);
  const effects = [
    player.effets.venin && 'Lame empoisonnée',
    player.effets.discretion && 'Pas silencieux',
    player.effets.savoir && 'Savoir ancien',
    player.effets.rempart >= world.tour && 'Rempart',
    player.surLaBarque && 'En barque',
  ].filter(Boolean);
  return {
    personnageId: player.personnageId,
    nom: sheet?.name || player.username || 'Aventurier',
    classe: CLASS_LABELS[sheet?.type] || 'Aventurier',
    description: sheet?.description || '',
    histoire: sheet?.lore_background || '',
    asset: sheet?.asset || '',
    capacite: sheet && {
      nom: sheet.special_ability.name,
      description: sheet.special_ability.description,
      attente: Math.max(0, (player.capaciteTour || 0) - world.tour),
    },
    stats: { force: stats.force, agilite: stats.agilite, intelligence: stats.intelligence, charisme: stats.charisme },
    attaque: attackStat(player) + chooseWeapon(player).bonus,
    arme: chooseWeapon(player).name,
    defense: defenseOf(player),
    effets: effects,
    mort: player.mort,
    xp: player.xp,
  };
}

/** Tout ce qui concerne un joueur : santé, sac, lieu, fiche, quêtes. */
function toPlayerState(gameId, userId) {
  const session = getSession(gameId, userId);
  const { stats } = session;
  return {
    type: 'player_state',
    hp: stats.hp,
    maxHp: stats.max_hp,
    location: stats.location,
    inventory: stats.inventory.map((i) => i.name),
    items: stats.inventory.map(itemView),
    scene: publicScene(session),
    fiche: characterSheet(session),
    journal: journal(session),
  };
}

/** Écran de fin, ou null tant que la partie continue. */
function toEndState(game) {
  const world = getWorld(game.gameId);
  if (!world.fin) return null;
  return {
    type: 'game_end',
    gameId: game.gameId,
    ...world.fin,
    mode: game.mode,
    tours: world.tour,
    secondes: world.secondes,
    joueurs: getActiveParty(game.gameId).map(({ userId, player }) => ({
      id: userId,
      username: player.username || userId,
      personnageId: player.personnageId,
      personnage: nameOf('character', player.personnageId) || 'Aventurier',
      xp: player.xp,
      mort: player.mort && { cause: player.mort.cause, lieu: placeName(player.mort.lieu) },
    })),
    quetes: Object.entries(world.quests).filter(([, q]) => q.statut === 'terminee').map(([id]) => WORLD.quests[id].name),
  };
}

module.exports = { toPlayerState, toEndState };
