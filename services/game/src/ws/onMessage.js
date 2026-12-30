const { handleTurn } = require('../game/handleTurn');
const { getPlayer } = require('../game/sessionStore');
const { toPlayerState, toEndState } = require('../game/views');
const { saveNow, autosave, nextTurn, closeGame } = require('../game/saves');
const {
  getGame,
  isMember,
  setLobbyReady,
  setLobbyPick,
  setLobbyVisibility,
  banFromLobby,
  addLobbyChat,
  toLobbyState,
  ensureLobbyPlayer,
  startLobby,
  canAct,
  setBusy,
  spendPa,
  toTurnState,
  toPartyState,
  appendCombatLog,
  PAUSED,
} = require('../game/gameRegistry');
const { broadcast, broadcastEach } = require('./rooms');
const { quitTable, settleTable, refreshPlayers } = require('./table');
const { cancelInvitation } = require('../social/service');
const { limits } = require('../security/rateLimit');
const { cleanId, cleanText, MAX_ACTION } = require('../security/validate');

function safeSend(ws, payload) {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify(payload));
  }
}

/** Renvoie à un joueur tout ce qu'il faut pour afficher la partie. */
function sendFullState(ws, game, userId) {
  safeSend(ws, toTurnState(game));
  const shared = Array.isArray(game.combatLog) ? game.combatLog : [];
  safeSend(ws, { type: 'history', messages: shared.length ? shared : getPlayer(game.gameId, userId).messagesHistory });
  safeSend(ws, toPlayerState(game.gameId, userId));
  safeSend(ws, toPartyState(game));
  const end = toEndState(game);
  if (end) safeSend(ws, end);
}

async function onMessage(ws, raw) {
  let data;
  try {
    data = JSON.parse(String(raw));
  } catch {
    safeSend(ws, { type: 'error', text: 'Invalid JSON.' });
    return;
  }

  // "null", un nombre ou un tableau sont du JSON valide : sans ce contrôle, lire
  // data.type faisait tomber tout le service.
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    safeSend(ws, { type: 'error', text: 'Invalid message.' });
    return;
  }

  const userId = String(ws.user.sub);
  const { gameId } = ws;
  const { type } = data;

  const flow = limits.socket.take(userId);
  if (!flow.ok) {
    ws.close(1008, 'Too many messages.');
    return;
  }

  if (type === 'lobby_sync') {
    const game = getGame(gameId);
    if (!game) {
      safeSend(ws, { type: 'error', text: 'Game not found.' });
      return;
    }
    if (!isMember(gameId, userId)) {
      safeSend(ws, { type: 'error', text: 'Not a member of this game.' });
      return;
    }
    ensureLobbyPlayer(game, userId, ws.user?.username || null);
    safeSend(ws, toLobbyState(game));
    if (game.lobby?.started) {
      safeSend(ws, toTurnState(game));
    }
    return;
  }

  if (type === 'turn_sync') {
    const game = getGame(gameId);
    if (!game) {
      safeSend(ws, { type: 'error', text: 'Game not found.' });
      return;
    }
    if (!isMember(gameId, userId)) {
      safeSend(ws, { type: 'error', text: 'Not a member of this game.' });
      return;
    }
    sendFullState(ws, game, userId);
    return;
  }

  if (type === 'lobby_ready') {
    const result = setLobbyReady(gameId, userId, data.ready);
    if (!result.ok) {
      safeSend(ws, { type: 'error', text: result.error });
      return;
    }
    broadcast(gameId, result.state);
    return;
  }

  if (type === 'lobby_pick') {
    const result = setLobbyPick(gameId, userId, data.personnageId, data.points, data.place);
    if (!result.ok) {
      safeSend(ws, { type: 'error', text: result.error });
      return;
    }
    broadcast(gameId, result.state);
    return;
  }

  if (type === 'lobby_visibilite') {
    const result = setLobbyVisibility(gameId, userId, data.visibilite);
    if (!result.ok) {
      safeSend(ws, { type: 'error', text: result.error });
      return;
    }
    broadcast(gameId, result.state);
    return;
  }

  if (type === 'lobby_kick') {
    const target = cleanId(data.userId);
    const result = banFromLobby(gameId, userId, target);
    if (!result.ok) {
      safeSend(ws, { type: 'error', text: result.error });
      return;
    }
    quitTable(gameId, target, 'exclu');
    // L'invitation qui l'avait fait entrer ne doit pas le ramener.
    await cancelInvitation(gameId, target);
    return;
  }

  if (type === 'lobby_chat') {
    if (!limits.chat.take(userId).ok) {
      safeSend(ws, { type: 'error', text: 'Doucement ! Attends quelques secondes avant d’écrire.' });
      return;
    }
    const result = addLobbyChat(gameId, userId, data.text);
    if (!result.ok) {
      safeSend(ws, { type: 'error', text: result.error });
      return;
    }
    broadcast(gameId, {
      type: 'lobby_chat',
      ...result.message,
    });
    return;
  }

  if (type === 'lobby_start') {
    const result = startLobby(gameId, userId);
    if (!result.ok) {
      safeSend(ws, { type: 'error', text: result.error });
      return;
    }
    broadcast(gameId, result.state);
    if (result.start) {
      broadcast(gameId, result.start);
      if (result.start.turn) {
        broadcast(gameId, result.start.turn);
      }
    }
    if (!result.already) {
      autosave(gameId);
      refreshPlayers(...getGame(gameId).playerIds);
    }
    return;
  }

  if (type === 'save') {
    if (!limits.save.take(userId).ok) {
      safeSend(ws, { type: 'save_result', ok: false, error: 'Tu viens de sauvegarder. Attends un peu.' });
      return;
    }
    safeSend(ws, { type: 'save_result', ...(await saveNow(gameId, userId, data.name)) });
    return;
  }

  if (type === 'end_turn') {
    const game = getGame(gameId);
    if (!game || !game.lobby?.started) {
      safeSend(ws, { type: 'error', text: 'Game has not started.' });
      return;
    }
    if (!isMember(gameId, userId)) {
      safeSend(ws, { type: 'error', text: 'Not a member of this game.' });
      return;
    }
    const turn = toTurnState(game);
    if (String(turn.currentTurnUserId) !== userId) {
      safeSend(ws, { type: 'error', text: 'Not your turn.' });
      return;
    }
    if (turn.busy) {
      safeSend(ws, { type: 'error', text: 'A turn is already being resolved.' });
      return;
    }
    if (turn.pause) {
      safeSend(ws, { type: 'error', text: PAUSED });
      return;
    }
    const advanced = nextTurn(gameId);
    if (!advanced.ok) {
      safeSend(ws, { type: 'error', text: advanced.error });
      return;
    }
    broadcast(gameId, advanced.state);
    settleTable(gameId);
    return;
  }

  if (type !== 'action' || typeof data.message !== 'string' || !data.message.trim()) {
    safeSend(ws, {
      type: 'error',
      text: 'Expected lobby_*, turn_sync, end_turn or { type: "action", message: "..." }',
    });
    return;
  }

  const gate = canAct(gameId, userId);
  if (!gate.ok) {
    safeSend(ws, { type: 'error', text: gate.error });
    return;
  }

  const message = cleanText(data.message, MAX_ACTION);
  if (!message) {
    safeSend(ws, { type: 'error', text: `Une action fait au plus ${MAX_ACTION} caractères.` });
    return;
  }

  // Chaque action est un appel payant à l'IA, même quand elle ne coûte aucun PA.
  const quota = limits.action.take(userId);
  if (!quota.ok) {
    safeSend(ws, { type: 'error', text: `Trop d'actions à la suite. Réessaie dans ${quota.retryAfter} s.` });
    return;
  }

  setBusy(gameId, true);
  broadcast(gameId, toTurnState(getGame(gameId)));

  try {
    const result = await handleTurn(message, userId, gameId, { availablePa: gate.pa });

    const cost = result.cost || 0;
    let turnState = toTurnState(getGame(gameId));
    if (cost > 0) {
      const spent = spendPa(gameId, userId, cost);
      if (!spent.ok) {
        safeSend(ws, { type: 'error', text: spent.error });
      } else {
        turnState = spent.state;
        // Un héros qui tombe rend la main, sinon la table attendrait un mort.
        if (!result.fin && (spent.pa <= 0 || getPlayer(gameId, userId).mort)) {
          const advanced = nextTurn(gameId);
          if (advanced.ok) turnState = advanced.state;
        }
      }
    }

    // L'intention reste au serveur : elle peut citer ce que le joueur ne doit pas voir.
    const { intention, ...shown } = result;
    broadcast(gameId, {
      ...shown,
      userId,
      username: ws.user?.username || userId,
      message,
      paSpent: cost,
    });
    const log = [];
    if (message) {
      log.push({
        id: `${Date.now()}-u`,
        userId,
        username: ws.user?.username || userId,
        role: 'user',
        text: message,
      });
    }
    if (result.text) {
      log.push({
        id: `${Date.now()}-mj`,
        role: 'assistant',
        username: 'MJ',
        text: result.text,
      });
    }
    appendCombatLog(gameId, log);
    broadcast(gameId, turnState);
    if (result.fin) {
      await closeGame(gameId);
      broadcast(gameId, toEndState(getGame(gameId)));
      refreshPlayers(...getGame(gameId).playerIds);
    }
  } catch (err) {
    // Le détail reste dans les journaux : il contient des adresses internes.
    console.error('turn failed', gameId, err.message);
    safeSend(ws, { type: 'error', text: 'Le maître du jeu ne répond pas. Réessaie dans un instant.' });
  } finally {
    setBusy(gameId, false);
    const game = getGame(gameId);
    if (game) {
      broadcast(gameId, toTurnState(game));
      broadcast(gameId, toPartyState(game));
    }
    // Toute la table : un objet ramassé disparaît aussi du décor des autres.
    broadcastEach(gameId, (id) => toPlayerState(gameId, id));
    settleTable(gameId);
  }
}

module.exports = { onMessage };