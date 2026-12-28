// Le vrai serveur, avec une base et une IA remplacées en mémoire.   npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const http = require('node:http');
const net = require('node:net');
const jwt = require('jsonwebtoken');
const WebSocket = require('ws');

process.env.ABSENCE_MS = '150';
delete process.env.SKIP_JWT;
delete process.env.VAULT_ROLE_ID;

const stub = (file, exports) => {
  const id = require.resolve(file);
  require.cache[id] = { id, filename: id, loaded: true, exports };
};
const nothing = async () => ({ rows: [], rowCount: 0 });
stub('../src/db/gamesRepo', { pool: { query: nothing }, initGamesTable: nothing, loadGames: async () => [], saveGame: nothing, setPassword() {} });
stub('../src/db/sessionRepo', { initSessionTables: nothing, loadSessions: async () => ({ worlds: [], players: [] }), saveWorld: nothing, savePlayer: nothing, deletePlayers: nothing });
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

test('le tour d’un joueur parti passe au suivant', async () => {
  const { one, two } = await startedGame(50, 51);
  assert.equal(two.last('turn_state').currentTurnUserId, '50');
  one.ws.close();
  await pause(350);
  assert.equal(two.last('turn_state').currentTurnUserId, '51');
  two.ws.close();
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
