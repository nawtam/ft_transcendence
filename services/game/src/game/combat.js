/**
 * Combat : statistiques du personnage et des fiches, formule dans regles.json.
 *
 *   dégâts du héros    = dé + statistique de classe + arme − défense adverse (au moins 1)
 *   dégâts de l'ennemi = dé + moitié de son attaque − défense du héros (au moins 1)
 */
const { WORLD, RULES, get } = require('./content');
const { toItem, BASE_WEAPON } = require('./sessionStore');

const { combat: FIGHT, joueur: HERO } = RULES;

// Remplaçable dans les tests.
const dice = { roll: (faces) => Math.floor(Math.random() * faces) + 1 };

const classOf = (player) => get('character', player.personnageId)?.type;
const attackStat = (player) => {
  const stats = player.playerStats;
  const own = HERO.statistique_attaque[classOf(player)];
  return own ? stats[own] : Math.max(stats.force, stats.agilite, stats.intelligence, stats.charisme);
};

function weapons(player) {
  return player.playerStats.inventory.filter((i) => i.type === 'arme').map((i) => {
    const effects = get('item', i.id)?.effects || {};
    return { id: i.id, name: i.name, bonus: effects.attaque ?? HERO.arme_de_base.attaque, pierce: Boolean(effects.perce_ecailles) };
  }).sort((a, b) => b.bonus - a.bonus);
}

/** Arme demandée si elle est dans le sac, sinon la meilleure. */
function chooseWeapon(player, wantedId) {
  const owned = weapons(player);
  return owned.find((w) => w.id === wantedId) || owned[0] || { id: 'poings', name: 'poings nus', bonus: 0, pierce: false };
}

function defenseOf(player) {
  const armor = Math.max(0, ...player.playerStats.inventory.map((i) => get('item', i.id)?.effects?.defense || 0));
  return Math.floor(player.playerStats.agilite / FIGHT.agilite_pour_un_point_de_defense) + armor;
}

/** Un héros tombe : ses affaires restent sur place pour ses compagnons. */
function kill(session, member, cause) {
  const { player } = member;
  const { location, inventory } = player.playerStats;
  player.playerStats.hp = 0;
  player.mort = { cause, lieu: location, tour: session.world.tour };
  player.surLaBarque = false;
  player.attente = null;
  player.effets = {};
  session.world.rooms[location].room_items.push(...inventory.filter((i) => i.id !== BASE_WEAPON.id));
  player.playerStats.inventory = inventory.filter((i) => i.id === BASE_WEAPON.id);
}

/** Qui encaisse les coups : le héros, ou le compagnon qui le couvre de son rempart. */
function shieldBearer(session) {
  const self = { userId: session.userId, player: session.player };
  const guard = [self, ...session.allies].find((m) => !m.player.mort && (m.player.effets.rempart || 0) >= session.world.tour);
  return guard ? { ...guard, bonus: RULES.capacites[guard.player.personnageId]?.defense || 0 } : { ...self, bonus: 0 };
}

/** Un coup porté par l'ennemi. Renvoie { name, damage, down }. */
function enemyHit(session, enemy, attack) {
  const bearer = shieldBearer(session);
  const damage = Math.max(1, dice.roll(FIGHT.de) + Math.round(attack * FIGHT.part_attaque_adverse) - defenseOf(bearer.player) - bearer.bonus);
  const stats = bearer.player.playerStats;
  stats.hp = Math.max(0, stats.hp - damage);
  const down = stats.hp === 0;
  if (down) kill(session, bearer, `Tombé sous les coups de ${enemy.name}`);
  return { userId: bearer.userId, covered: bearer.userId !== session.userId, damage, down };
}

/**
 * Quelques échanges de coups. « enemy » est l'objet vivant du lieu (hp modifié ici).
 * stats : { attack, defense } de la fiche.
 */
function fight(session, enemy, stats, { weaponId, behavior, onDown }) {
  const { player } = session;
  const weapon = chooseWeapon(player, weaponId);
  const venom = player.effets.venin || 0;
  if (venom) {
    enemy.venin = venom;
    player.effets.venin = 0;
  }
  const surprise = player.effets.discretion ? RULES.capacites[player.personnageId]?.degats || 0 : 0;
  player.effets.discretion = false;
  // Excalibur et le venin annulent les écailles ; le reste s'y brise.
  const defense = weapon.pierce || enemy.venin ? 0 : stats.defense;
  enemy.engage = true;

  const rounds = [];
  let outcome = 'ongoing';
  const hpBefore = player.playerStats.hp;
  for (let n = 1; n <= FIGHT.echanges_par_action && outcome === 'ongoing'; n += 1) {
    const bonus = n === 1 ? surprise : 0;
    const damage = Math.max(1, dice.roll(FIGHT.de) + attackStat(player) + weapon.bonus + bonus + (enemy.venin || 0) - defense);
    enemy.hp = Math.max(0, enemy.hp - damage);
    const round = { round: n, player_damage: damage, enemy_hp_left: enemy.hp };
    rounds.push(round);
    if (enemy.hp === 0) outcome = 'victory';
    else if (behavior === 'fuit_si_blesse' && enemy.hp / enemy.max_hp <= FIGHT.seuil_de_fuite) outcome = 'fled';
    else if (!bonus) {
      const hit = enemyHit(session, enemy, stats.attack);
      round.enemy_damage = hit.damage;
      round.covered = hit.covered;
      if (player.mort) outcome = 'defeat';
    }
  }
  if (outcome === 'victory' || outcome === 'fled') onDown?.(outcome);
  return {
    target: enemy.name,
    weapon: weapon.name,
    rounds,
    rounds_count: rounds.length,
    total_player_damage: rounds.reduce((s, r) => s + r.player_damage, 0),
    total_enemy_damage: rounds.reduce((s, r) => s + (r.enemy_damage || 0), 0),
    enemy_killed: outcome === 'victory',
    enemy_fled: outcome === 'fled',
    player_defeated: outcome === 'defeat',
    outcome,
    player_hp_before: hpBefore,
    player_hp_left: player.playerStats.hp,
    hp_left: enemy.hp,
    max_hp: enemy.max_hp,
    scales: Boolean(stats.defense >= 12 && defense > 0),
    venom: Boolean(enemy.venin),
  };
}

const lootOf = (ids) => ids.filter((id) => WORLD.items[id]).map(toItem);

module.exports = { dice, fight, enemyHit, kill, defenseOf, attackStat, chooseWeapon, lootOf };
