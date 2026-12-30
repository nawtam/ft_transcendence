// Le vrai serveur, avec une base et une IA remplacées en mémoire.   npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const http = require('node:http');
const net = require('node:net');
const jwt = require('jsonwebtoken');
const WebSocket = require('ws');

process.env.ABSENCE_MS = '150';
process.env.LOBBY_ABSENCE_MS = '400';
delete process.env.SKIP_JWT;
delete process.env.VAULT_ROLE_ID;

const stub = (file, exports) => {
  const id = require.resolve(file);
  require.cache[id] = { id, filename: id, loaded: true, exports };
};
const nothing = async () => ({ rows: [], rowCount: 0 });
stub('../src/db/gamesRepo', { pool: { query: nothing }, initGamesTable: nothing, loadGames: async () => [], saveGame: nothing, deleteGame: nothing, setPassword() {} });
stub('../src/db/sessionRepo', { initSessionTables: nothing, loadSessions: async () => ({ worlds: [], players: [] }), saveWorld: nothing, savePlayer: nothing, deletePlayers: nothing, deletePlayer: nothing, deleteWorld: nothing });
let asked = 0;
stub('../src/ia/client', {
  interpret: async () => { asked += 1; return { intention: null }; },
  narrate: async () => { throw new Error('IA en panne'); },
});

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});
process.env.JWT_PUBLIC_KEY = publicKey;

let port;
const ready = new Promise((resolve) => {
  const { listen } = net.Server.prototype;
  http.Server.prototype.listen = function local(_port, done) {
    return listen.call(this, 0, '127.0.0.1', () => { port = this.address().port; this.unref(); done?.(); resolve(); });
  };
});
require('../src/index');

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const cookie = (id, seconds = 60) => `access_token=${jwt.sign({ type: 'access', username: `j${id}` }, privateKey, { algorithm: 'RS256', issuer: 'auth', audience: 'rpg', subject: String(id), expiresIn: seconds })}`;
const call = (id, method, url, body, headers = {}) => fetch(`http://127.0.0.1:${port}${url}`, {
  method, headers: { 'Content-Type': 'application/json', ...(id ? { Cookie: cookie(id) } : {}), ...headers }, body: body && JSON.stringify(body),
});
function connect(gameId, { id, seconds, headers = {} } = {}) {
  return new Promise((resolve) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/?gameId=${gameId}`, { headers: { ...(id ? { Cookie: cookie(id, seconds) } : {}), ...headers } });
    const link = { ws, got: [], send: (o) => ws.send(typeof o === 'string' ? o : JSON.stringify(o)), last: (type) => link.got.filter((m) => m.type === type).at(-1) };
    link.closed = new Promise((r) => ws.on('close', r));
    ws.on('message', (m) => link.got.push(JSON.parse(String(m))));
    ws.on('error', () => {});
    ws.on('unexpected-response', (_q, res) => { link.status = res.statusCode; resolve(link); });
    ws.on('open', async () => { await pause(40); resolve(link); });
  });
}
async function startedGame(a, b) {
  const game = await (await call(a, 'POST', '/games', { mode: 'cooperatif', maxPlayers: 2 })).json();
  assert.equal((await call(b, 'POST', `/games/${game.gameId}/join`, {})).status, 200);
  const [one, two] = [await connect(game.gameId, { id: a }), await connect(game.gameId, { id: b })];
  for (const link of [one, two]) link.send({ type: 'lobby_ready', ready: true });
  await pause(60);
  one.send({ type: 'lobby_start' });
  await pause(60);
  one.send({ type: 'turn_sync' });
  await pause(60);
  return { gameId: game.gameId, one, two };
}
const alive = async () => assert.equal((await call(null, 'GET', '/health')).status, 200);

test.before(() => ready);
test.after(() => setTimeout(() => process.exit(), 50).unref());

test('rien n’est accessible sans session', async () => {
  for (const [method, url] of [['GET', '/games'], ['GET', '/games/x'], ['POST', '/games'], ['POST', '/games/x/join']]) {
    assert.equal((await call(null, method, url, method === 'POST' ? {} : undefined)).status, 401, `${method} ${url}`);
  }
  assert.equal((await call(1, 'POST', '/test-turn', {})).status, 404);
  assert.equal((await call(1, 'POST', '/reset-session', {})).status, 404);
});

test('une trame mal formée ou un message absurde n’arrête pas le serveur', async () => {
  await new Promise((resolve) => {
    const socket = net.connect(port, '127.0.0.1', () => socket.write(`GET /?gameId=x HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${crypto.randomBytes(16).toString('base64')}\r\nSec-WebSocket-Version: 13\r\n\r\n`));
    socket.once('data', () => socket.write(Buffer.from([0x81, 0x05, 1, 2, 3, 4, 5])));
    socket.on('close', resolve); socket.on('error', resolve);
  });
  await alive();
  const { one, two } = await startedGame(10, 11);
  for (const bad of ['null', '[]', '12', '{', '{"type":{}}', '{"type":"action","message":{"a":1}}', '{"type":"lobby_pick","personnageId":[1]}']) one.send(bad);
  await pause(80);
  await alive();
  one.ws.close(); two.ws.close();
});

test('WebSocket : autre site refusé, étranger refusé, session expirée fermée', async () => {
  const game = await (await call(20, 'POST', '/games', { mode: 'solo' })).json();
  assert.equal((await connect(game.gameId, { id: 20, headers: { Origin: 'https://pirate.example' } })).status, 403);
  assert.equal(await (await connect(game.gameId, { id: 21 })).closed, 1008);
  assert.equal(await (await connect(game.gameId)).closed, 4401);
  assert.equal(await (await connect(game.gameId, { id: 20, seconds: 1 })).closed, 4401);
});

test('une partie privée ne révèle rien aux autres joueurs', async () => {
  const game = await (await call(30, 'POST', '/games', { mode: 'cooperatif', maxPlayers: 3, visibilite: 'prive', password: 'sésame', titre: 'Secret' })).json();
  assert.match(game.gameId, /^game-([a-z0-9]{4}-){2}[a-z0-9]{4}$/);
  const seen = await (await call(31, 'GET', `/games/${game.gameId}`)).text();
  for (const secret of ['Secret', 'scrypt', 'playerIds', 'hostUserId']) assert.ok(!seen.includes(secret), secret);
  const listed = await (await call(31, 'GET', '/games')).text();
  assert.ok(!listed.includes(game.gameId));
  assert.equal((await call(31, 'POST', `/games/${game.gameId}/join`, { password: 'faux' })).status, 400);
  assert.equal((await call(31, 'POST', `/games/${game.gameId}/join`, { password: 'sésame' })).status, 200);
});

test('points d’action : vérifiés avant d’agir, et dépensés même si le narrateur tombe', async () => {
  const { one, two } = await startedGame(40, 41);
  for (const left of [2, 1]) {
    one.send({ type: 'action', message: 'je regarde' });
    await pause(80);
    assert.equal(one.last('turn_state').paByUser['40'], left);
  }
  const before = JSON.stringify(one.last('player_state'));
  one.send({ type: 'action', message: 'je me repose' });
  await pause(80);
  assert.equal(one.last('turn_state').paByUser['40'], 1, 'se reposer coûte 2 PA : c’est refusé');
  assert.equal(JSON.stringify(one.last('player_state')), before, 'et rien n’a changé dans le monde');

  const before2 = asked;
  two.send({ type: 'action', message: 'je joue hors de mon tour' });
  await pause(80);
  assert.equal(asked, before2, 'l’IA n’est pas appelée');
  one.ws.close(); two.ws.close();
});

test('dernier joueur : la partie se met en pause, et reprend au retour d’un joueur', async () => {
  const { gameId, one, two } = await startedGame(50, 51);
  assert.equal(two.last('turn_state').pause, null);
  // Page fermée : on attend un peu, puis la table s'arrête sans que le tour change de main.
  one.ws.close();
  await pause(350);
  let turn = two.last('turn_state');
  assert.deepEqual([turn.currentTurnUserId, turn.pause.dernier, turn.pause.absents.map((a) => [a.id, a.quitte])], ['50', false, [['50', false]]]);

  // Départ pour de bon : le dernier a la main, mais ne peut pas avancer.
  assert.equal((await call(50, 'POST', `/games/${gameId}/leave`, {})).status, 200);
  turn = two.last('turn_state');
  assert.deepEqual([turn.currentTurnUserId, turn.pause.dernier, turn.pause.absents.map((a) => a.quitte)], ['51', true, [true]]);
  two.send({ type: 'action', message: 'je vais à la forge' });
  two.send({ type: 'end_turn' });
  await pause(80);
  assert.deepEqual(two.got.filter((m) => m.type === 'error').map((m) => /en pause/.test(m.text)), [true, true]);

  // Un inconnu n'entre pas, l'ancien joueur si, et l'histoire repart.
  assert.equal((await call(52, 'POST', `/games/${gameId}/join`, {})).status, 400);
  assert.equal((await call(50, 'POST', `/games/${gameId}/join`, {})).status, 200);
  assert.equal(two.last('turn_state').pause, null);
  const back = await connect(gameId, { id: 50 });
  two.send({ type: 'end_turn' });
  await pause(60);
  assert.equal(back.last('turn_state').currentTurnUserId, '50');

  // Le dernier parti, la partie n'existe plus : personne ne peut y revenir.
  for (const id of [50, 51]) assert.equal((await call(id, 'POST', `/games/${gameId}/leave`, {})).status, 200);
  assert.equal((await call(50, 'POST', `/games/${gameId}/join`, {})).status, 404);
});

test('le tour d’un joueur déconnecté passe au suivant quand il reste assez de monde', async () => {
  const ids = [55, 56, 57];
  const game = await (await call(55, 'POST', '/games', { mode: 'cooperatif', maxPlayers: 3 })).json();
  for (const id of [56, 57]) await call(id, 'POST', `/games/${game.gameId}/join`, {});
  const links = [];
  for (const id of ids) links.push(await connect(game.gameId, { id }));
  for (const link of links) link.send({ type: 'lobby_ready', ready: true });
  await pause(60);
  links[0].send({ type: 'lobby_start' });
  await pause(60);
  assert.equal(links[1].last('turn_state').currentTurnUserId, '55');
  links[0].ws.close();
  await pause(350);
  assert.deepEqual([links[1].last('turn_state').currentTurnUserId, links[1].last('turn_state').pause], ['56', null]);
  for (const link of links) link.ws.close();
});

test('quitter un lobby en sort vraiment, et l’hôte passe la main', async () => {
  const game = await (await call(70, 'POST', '/games', { mode: 'cooperatif', maxPlayers: 3 })).json();
  assert.equal((await call(71, 'POST', `/games/${game.gameId}/join`, {})).status, 200);
  const [one, two] = [await connect(game.gameId, { id: 70 }), await connect(game.gameId, { id: 71 })];
  assert.equal((await call(72, 'POST', `/games/${game.gameId}/leave`, {})).status, 404, 'on ne quitte pas une partie où l’on n’est pas');
  assert.equal((await call(70, 'POST', `/games/${game.gameId}/leave`, {})).status, 200);
  assert.equal(await one.closed, 1008);
  assert.equal(one.last('lobby_left').raison, 'quitte');
  const lobby = two.last('lobby_state');
  assert.deepEqual([lobby.players.map((p) => p.id), lobby.hostUserId], [['71'], '71']);
  assert.equal(await (await connect(game.gameId, { id: 70 })).closed, 1008, 'la porte est refermée');

  assert.equal((await call(71, 'POST', `/games/${game.gameId}/leave`, {})).status, 200);
  assert.equal((await call(71, 'GET', `/games/${game.gameId}`)).status, 404, 'un lobby vide disparaît');
});

test('partie sur invitation : sans mot de passe, on n’entre pas en connaissant le code', async () => {
  const res = await call(75, 'POST', '/games', { mode: 'cooperatif', maxPlayers: 3, visibilite: 'prive' });
  assert.equal(res.status, 201);
  const { gameId } = await res.json();
  for (const password of [undefined, '', 'null']) {
    assert.equal((await call(76, 'POST', `/games/${gameId}/join`, { password })).status, 403);
  }
  assert.equal((await (await call(76, 'GET', `/games/${gameId}`)).json()).hasPassword, false);
});

test('lobby : l’hôte exclut un joueur et change la visibilité, lui seul', async () => {
  const { gameId } = await (await call(150, 'POST', '/games', { mode: 'cooperatif', maxPlayers: 3 })).json();
  for (const id of [151, 152]) await call(id, 'POST', `/games/${gameId}/join`, {});
  const [host, guest, other] = [await connect(gameId, { id: 150 }), await connect(gameId, { id: 151 }), await connect(gameId, { id: 152 })];
  const listed = async (id) => (await (await call(id, 'GET', '/games')).json()).games.some((g) => g.gameId === gameId);

  guest.send({ type: 'lobby_kick', userId: '152' });
  guest.send({ type: 'lobby_visibilite', visibilite: 'prive' });
  host.send({ type: 'lobby_kick', userId: '150' });
  host.send({ type: 'lobby_visibilite', visibilite: 'secret' });
  await pause(60);
  assert.equal(guest.got.filter((m) => m.type === 'error').length, 2);
  assert.equal(host.got.filter((m) => m.type === 'error').length, 2, 'l’hôte ne s’exclut pas lui-même');

  assert.equal(await listed(153), true);
  host.send({ type: 'lobby_visibilite', visibilite: 'prive' });
  await pause(60);
  assert.equal(guest.last('lobby_state').visibilite, 'prive');
  assert.equal(await listed(153), false);
  assert.equal((await call(153, 'POST', `/games/${gameId}/join`, {})).status, 403);
  host.send({ type: 'lobby_visibilite', visibilite: 'public' });

  host.send({ type: 'lobby_kick', userId: '152' });
  assert.equal(await other.closed, 1008);
  assert.equal(other.last('lobby_left').raison, 'exclu');
  assert.deepEqual(host.last('lobby_state').players.map((p) => p.id), ['150', '151']);
  assert.equal((await call(152, 'POST', `/games/${gameId}/join`, {})).status, 403, 'la porte est fermée');
  assert.equal(await listed(152), false);
  assert.equal(JSON.stringify(await (await call(151, 'GET', `/games/${gameId}`)).json()).includes('exclus'), false);
  assert.equal((await call(152, 'POST', '/games', { mode: 'cooperatif', maxPlayers: 2 })).status, 201, 'il est libre de jouer ailleurs');
  for (const link of [host, guest]) link.ws.close();
});

test('un compte ne joue qu’une partie à la fois', async () => {
  const mine = await (await call(80, 'POST', '/games', { mode: 'cooperatif', maxPlayers: 3 })).json();
  const other = await (await call(81, 'POST', '/games', { mode: 'cooperatif', maxPlayers: 3 })).json();
  assert.equal((await call(80, 'POST', '/games', { mode: 'cooperatif', maxPlayers: 3 })).status, 409);
  assert.equal((await call(80, 'POST', '/solo', { personnageId: 'morvan' })).status, 409);
  assert.equal((await call(80, 'POST', `/games/${other.gameId}/join`, {})).status, 409);
  assert.equal((await call(80, 'POST', `/games/${mine.gameId}/join`, {})).status, 200, 'revenir dans la sienne reste possible');
  await call(80, 'POST', `/games/${mine.gameId}/leave`, {});
  assert.equal((await call(80, 'POST', `/games/${other.gameId}/join`, {})).status, 200);

  // Des demandes simultanées n'ouvrent pas deux parties, même avec un mot de passe long à calculer.
  const burst = await Promise.all([1, 2, 3, 4].map(() => call(82, 'POST', '/games', { mode: 'cooperatif', maxPlayers: 2, visibilite: 'prive', password: 'sésame' })));
  assert.deepEqual(burst.map((r) => r.status).sort(), [201, 409, 409, 409]);
});

test('lobby : une page fermée libère la place, une page rechargée la garde', async () => {
  const game = await (await call(90, 'POST', '/games', { mode: 'cooperatif', maxPlayers: 3 })).json();
  assert.equal((await call(91, 'POST', `/games/${game.gameId}/join`, {})).status, 200);
  const host = await connect(game.gameId, { id: 90 });
  const first = await connect(game.gameId, { id: 91 });
  first.ws.close();
  await pause(150);
  const again = await connect(game.gameId, { id: 91 });
  await pause(500);
  assert.equal(host.last('lobby_state').players.length, 2, 'revenu à temps');
  again.ws.close();
  await pause(550);
  assert.deepEqual(host.last('lobby_state').players.map((p) => p.id), ['90']);
  assert.equal((await call(91, 'POST', '/games', { mode: 'cooperatif', maxPlayers: 2 })).status, 201, 'il peut jouer ailleurs');
  host.ws.close();
});

test('en jeu : on quitte, on revient avec son état, et personne d’autre n’entre', async () => {
  const ids = [100, 101, 102];
  const game = await (await call(100, 'POST', '/games', { mode: 'cooperatif', maxPlayers: 4 })).json();
  for (const id of [101, 102]) await call(id, 'POST', `/games/${game.gameId}/join`, {});
  const links = [];
  for (const id of ids) links.push(await connect(game.gameId, { id }));
  for (const link of links) link.send({ type: 'lobby_ready', ready: true });
  await pause(60);
  links[0].send({ type: 'lobby_start' });
  await pause(60);
  links[0].send({ type: 'action', message: 'je vais à la forge' });
  await pause(120);
  links[0].send({ type: 'turn_sync' });
  await pause(60);
  const before = links[0].last('player_state');
  assert.equal(before.location, 'forge');

  assert.equal((await call(100, 'POST', `/games/${game.gameId}/leave`, {})).status, 200);
  assert.equal(links[1].last('turn_state').currentTurnUserId, '101', 'la main passe au suivant');
  assert.equal(links[1].last('turn_state').tour, 1);
  assert.deepEqual(links[1].last('party_state').players.map((p) => p.id), ['101', '102']);
  assert.equal((await call(103, 'POST', `/games/${game.gameId}/join`, {})).status, 400, 'un inconnu n’entre pas en cours de partie');
  assert.ok(!(await (await call(103, 'GET', '/games')).text()).includes(game.gameId));
  const listed = (await (await call(100, 'GET', '/games')).json()).games.find((g) => g.gameId === game.gameId);
  assert.equal(listed.peutRevenir, true);

  assert.equal((await call(100, 'POST', `/games/${game.gameId}/join`, {})).status, 200);
  const back = await connect(game.gameId, { id: 100 });
  back.send({ type: 'turn_sync' });
  await pause(60);
  assert.deepEqual([back.last('player_state').location, back.last('player_state').fiche.nom], ['forge', before.fiche.nom]);
  for (const link of [links[1], links[2], back]) link.ws.close();
});

test('trois joueurs : chacun joue à son tour et tous voient le même état', async () => {
  const ids = [60, 61, 62];
  const game = await (await call(ids[0], 'POST', '/games', { mode: 'cooperatif', maxPlayers: 3 })).json();
  for (const id of ids.slice(1)) assert.equal((await call(id, 'POST', `/games/${game.gameId}/join`, {})).status, 200);
  assert.equal((await call(63, 'POST', `/games/${game.gameId}/join`, {})).status, 400, 'la table est pleine');
  const links = [];
  for (const id of ids) links.push(await connect(game.gameId, { id }));
  for (const link of links) link.send({ type: 'lobby_ready', ready: true });
  await pause(60);
  links[0].send({ type: 'lobby_start' });
  await pause(60);
  links[0].send({ type: 'turn_sync' });
  await pause(60);
  for (const expected of ['60', '61', '62', '60']) {
    for (const link of links) assert.equal(link.last('turn_state').currentTurnUserId, expected);
    links[ids.indexOf(Number(expected))].send({ type: 'end_turn' });
    await pause(60);
  }
  for (const link of links) link.ws.close();
});
