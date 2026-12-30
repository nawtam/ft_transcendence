/**
 * Reprendre une sauvegarde : un lobby où chaque héros sauvegardé attend son joueur.
 *
 * Une place = un héros, désigné par le compte qui le jouait à la sauvegarde. Un
 * ancien joueur retrouve toujours le sien. Un nouveau venu prend un héros libre
 * tel qu'il était : son lieu, ses objets, ses blessures.
 */
const { get, nameOf, placeName, CLASS_LABELS } = require('./content');
const { importState, upgradePlayer } = require('./sessionStore');

/** Ce qu'on montre d'un héros sans ouvrir la partie. */
function heroCard(userId, player) {
  const sheet = get('character', player.personnageId);
  const { hp, max_hp: maxHp, location, inventory } = player.playerStats;
  return {
    id: String(userId),
    username: player.username || String(userId),
    personnageId: player.personnageId,
    personnage: nameOf('character', player.personnageId) || 'Aventurier',
    classe: CLASS_LABELS[sheet?.type] || 'Aventurier',
    lieu: placeName(location),
    pv: hp,
    pvMax: maxHp,
    xp: player.xp || 0,
    objets: inventory.map((i) => i.name),
    mort: Boolean(player.mort),
  };
}

function prepareResume(save) {
  return {
    nom: save.nom,
    tour: save.resume.tour,
    places: Object.entries(save.state.players).map(([id, state]) => heroCard(id, upgradePlayer(state))),
    etat: save.state,
  };
}

function take(seat, place) {
  Object.assign(seat, { place: place?.id || null, personnageId: place?.personnageId || null, classe: place?.classe || '' });
}

/** Un ancien joueur arrive : il retrouve son héros, même si un nouveau venu l'avait choisi. */
function claimOwnHero(game, userId) {
  const place = game.reprise.places.find((p) => p.id === userId);
  if (!place) return;
  for (const seat of Object.values(game.lobby.players)) {
    if (seat.id !== userId && seat.place === place.id) {
      take(seat, null);
      seat.ready = false;
    }
  }
  take(game.lobby.players[userId], place);
}

function pickHero(game, userId, placeId) {
  const { places } = game.reprise;
  if (places.some((p) => p.id === userId)) return { ok: false, error: 'Tu reprends ton propre personnage.' };
  const place = places.find((p) => p.id === placeId);
  if (!place) return { ok: false, error: 'Personnage inconnu.' };
  if (Object.values(game.lobby.players).some((s) => s.id !== userId && s.place === place.id)) return { ok: false, error: 'Character already taken.' };
  take(game.lobby.players[userId], place);
  return { ok: true };
}

/** Remet le monde et chaque héros dans l'état de la sauvegarde, avec les joueurs d'aujourd'hui. */
function resumeGame(game) {
  const { etat } = game.reprise;
  const table = etat.game;
  const holders = new Map(Object.values(game.lobby.players).filter((s) => s.place).map((s) => [s.place, s]));
  const nowPlayedBy = (id) => holders.get(String(id))?.id || String(id);

  const players = {};
  const seats = {};
  for (const [id, saved] of Object.entries(etat.players)) {
    const state = upgradePlayer(saved);
    const holder = holders.get(id);
    const uid = nowPlayedBy(id);
    const username = holder?.username || state.username;
    // Sans joueur, le héros reste en retrait : celui qui le jouait pourra revenir le prendre.
    players[uid] = { ...state, username, absent: !holder };
    seats[uid] = { ...table.lobby?.players?.[id], id: uid, username, ready: true, personnageId: state.personnageId };
    delete seats[uid].place;
  }
  importState(game.gameId, { world: etat.world, players });

  // L'ordre de jeu est celui de la sauvegarde ; ceux qui étaient déjà partis viennent après.
  const order = [...new Set([...table.playerIds.map(String), ...Object.keys(etat.players)])];
  game.playerIds = order.filter((id) => holders.has(id)).map(nowPlayedBy);
  game.partis = Object.keys(etat.players).filter((id) => !holders.has(id));
  game.lobby.players = seats;

  const current = nowPlayedBy(table.combat?.currentTurnUserId);
  game.combat = {
    ...table.combat,
    busy: false,
    currentTurnUserId: current,
    turnIndex: Math.max(0, game.playerIds.indexOf(current)),
    paByUser: Object.fromEntries(Object.entries(table.combat?.paByUser || {}).map(([id, pa]) => [nowPlayedBy(id), pa])),
  };
  game.combatLog = (table.combatLog || []).map((line) => (line.userId ? { ...line, userId: nowPlayedBy(line.userId) } : line));
  // Même histoire que l'originale : sa fin ne compte qu'une fois au classement.
  game.origineId = table.origineId || table.gameId;
  delete game.reprise;
}

module.exports = { heroCard, prepareResume, claimOwnHero, pickHero, resumeGame };
