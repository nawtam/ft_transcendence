// Sauvegardes, profils, amis, messages : le vrai serveur sur une vraie base PostgreSQL.
// Ignoré si PGHOST n'est pas défini.   PGHOST=... PGPASSWORD=... npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const http = require('node:http');
const net = require('node:net');
const jwt = require('jsonwebtoken');
const WebSocket = require('ws');

const skip = !process.env.PGHOST;
process.env.PRESENCE_MS = '100';
delete process.env.SKIP_JWT;
delete process.env.VAULT_ROLE_ID;
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});
process.env.JWT_PUBLIC_KEY = publicKey;
require('./stubs').stub('ia/client.js', { interpret: async () => ({ intention: null }), narrate: async () => ({}) });

let port;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
// Identifiants propres à chaque passage : la base peut servir plusieurs fois.
const run = Date.now().toString(36);
const [ana, bob, cleo, dan, eve, fay, gus] = ['ana', 'bob', 'cleo', 'dan', 'eve', 'fay', 'gus'].map((n) => `${n}${run}`);
const cookie = (id) => `access_token=${jwt.sign({ type: 'access', username: id }, privateKey, { algorithm: 'RS256', issuer: 'auth', audience: 'rpg', subject: id, expiresIn: 600 })}`;
async function call(id, method, url, body) {
  const res = await fetch(`http://127.0.0.1:${port}${url}`, { method, headers: { 'Content-Type': 'application/json', Cookie: cookie(id) }, body: body && JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
}
function connect(id, query) {
  return new Promise((resolve) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/?${query}`, { headers: { Cookie: cookie(id) } });
    const link = { ws, got: [], send: (o) => ws.send(JSON.stringify(o)), last: (type) => link.got.filter((m) => m.type === type).at(-1) };
    link.closed = new Promise((r) => ws.on('close', r));
    ws.on('message', (m) => link.got.push(JSON.parse(String(m))));
    ws.on('open', async () => { await pause(120); resolve(link); });
  });
}
const social = (id) => connect(id, 'canal=social');
const befriend = async (a, b) => {
  assert.equal((await call(a, 'POST', '/friends', { userId: b })).status, 200);
  assert.equal((await call(b, 'POST', `/friends/${a}/accept`, {})).status, 200);
};

test.before(async () => {
  if (skip) return;
  const ready = new Promise((resolve) => {
    const { listen } = net.Server.prototype;
    http.Server.prototype.listen = function local(_port, done) {
      return listen.call(this, 0, '127.0.0.1', () => { port = this.address().port; this.unref(); done?.(); resolve(); });
    };
  });
  require('../src/index');
  await ready;
  for (const id of [ana, bob, cleo, dan, eve, fay, gus]) await call(id, 'GET', '/me');
});
test.after(() => { if (!skip) setTimeout(() => process.exit(), 50).unref(); });

/** Un compte ne joue qu'une partie à la fois : il quitte la précédente. */
async function quit(id) {
  const { partie } = (await call(id, 'GET', '/social')).body;
  if (partie) assert.equal((await call(id, 'POST', `/games/${partie.gameId}/leave`, {})).status, 200);
}

async function solo(id, extra = {}) {
  await quit(id);
  const { status, body } = await call(id, 'POST', '/solo', { personnageId: 'sire-arthur', points: { force: 3, agilite: 2 }, ...extra });
  assert.equal(status, 201, JSON.stringify(body));
  return body.gameId;
}

test('solo : la partie démarre aussitôt et se sauvegarde', { skip }, async () => {
  assert.equal((await call(ana, 'POST', '/solo', { personnageId: 'inconnu' })).status, 400);
  assert.equal((await call(ana, 'POST', '/solo', { personnageId: 'morvan', points: { force: 9 } })).status, 400);
  const gameId = await solo(ana);
  const game = await connect(ana, `gameId=${gameId}`);
  game.send({ type: 'turn_sync' });
  await pause(100);
  assert.equal(game.last('turn_state').currentTurnUserId, ana);
  assert.equal(game.last('player_state').fiche.nom, 'Sire Arthur');
  assert.equal(game.last('player_state').fiche.stats.force, 9);

  game.send({ type: 'action', message: 'je vais au château' });
  await pause(200);
  game.send({ type: 'save', name: 'Devant la herse' });
  await pause(200);
  assert.equal(game.last('save_result').ok, true);
  game.send({ type: 'action', message: 'je vais à la place' });
  await pause(200);
  assert.equal(game.last('player_state').location, 'place-village');

  const { body } = await call(ana, 'GET', '/saves');
  assert.deepEqual(body.sauvegardes.map((s) => s.type).sort(), ['auto', 'manuelle']);
  const manual = body.sauvegardes.find((s) => s.type === 'manuelle');
  assert.equal(manual.resume.lieu, 'Château de Lancélion');
  assert.equal(manual.resume.personnage, 'Sire Arthur');
  assert.equal(manual.state, undefined, 'la liste ne transporte pas le contenu');

  // Personne d'autre ne la voit, ne la charge, ne la renomme, ne l'efface.
  assert.equal((await call(bob, 'GET', '/saves')).body.sauvegardes.length, 0);
  for (const [action, data] of [['load', {}], ['rename', { nom: 'volée' }], ['delete', {}]]) {
    assert.equal((await call(bob, 'POST', `/saves/${manual.id}/${action}`, data)).status, 404, action);
  }
  assert.equal((await call(ana, 'POST', `/saves/${manual.id}/load`, {})).status, 409, 'pas pendant une partie');
  await quit(ana);
  assert.equal(await game.closed, 1008);
  assert.equal((await call(ana, 'POST', '/saves/pas-un-uuid/load', {})).status, 404);
  const { status, body: again } = await call(ana, 'POST', `/saves/${manual.id}/load`, {});
  assert.deepEqual([status, again.started, again.mode], [200, true, 'solo'], 'seul, on repart tout de suite');
  assert.notEqual(again.gameId, gameId);
  const resumed = await connect(ana, `gameId=${again.gameId}`);
  resumed.send({ type: 'turn_sync' });
  await pause(100);
  assert.equal(resumed.last('player_state').location, 'chateau');
  await quit(ana);
  assert.equal((await call(ana, 'POST', `/saves/${manual.id}/rename`, { nom: 'La herse' })).body.nom, 'La herse');
  assert.equal((await call(ana, 'POST', `/saves/${manual.id}/delete`, {})).status, 200);
  assert.equal((await call(ana, 'POST', `/saves/${manual.id}/load`, {})).status, 404);
});

test('amis : demande, acceptation, présence en direct', { skip }, async () => {
  const [a, b] = [await social(ana), await social(bob)];
  assert.ok((await call(ana, 'GET', `/players?q=${bob.slice(0, 5)}`)).body.joueurs.some((j) => j.id === bob));
  assert.equal((await call(ana, 'GET', '/players?q=%25%25')).body.joueurs.length, 0, 'un joker ne liste pas les comptes');
  assert.equal((await call(ana, 'POST', '/friends', { userId: ana })).status, 400);
  assert.equal((await call(ana, 'POST', '/friends', { userId: bob })).body.statut, 'demande');
  await pause(60);
  assert.equal(b.last('social_state').recues[0].id, ana);
  const seen = b.last('notification').notification;
  assert.deepEqual([seen.type, seen.ref, seen.de, seen.lue], ['demande_ami', ana, ana, false]);
  b.got.length = 0;
  assert.equal((await call(ana, 'POST', '/friends', { userId: bob })).status, 409, 'insister ne renvoie rien');
  assert.equal(b.last('notification'), undefined);
  assert.equal((await call(bob, 'POST', '/notifications/read', {})).status, 200);
  assert.equal((await call(bob, 'GET', '/social')).body.notifications[0].lue, true);
  assert.equal((await call(ana, 'POST', `/friends/${bob}/accept`, {})).status, 404, 'on n’accepte pas sa propre demande');
  const before = (await call(ana, 'GET', `/profiles/${bob}`)).body;
  assert.deepEqual([before.id, before.statut, before.historique], [bob, null, null], 'présence et parties réservées aux amis');
  assert.equal((await call(ana, 'GET', '/profiles/personne-du-tout')).status, 404);
  assert.equal((await call(bob, 'POST', `/friends/${ana}/accept`, {})).status, 200);
  await pause(60);
  assert.equal(a.last('social_state').amis[0].statut, 'en-ligne');
  assert.equal(a.last('notification').notification.type, 'ami_accepte');
  assert.deepEqual((await call(bob, 'GET', '/social')).body.notifications, [], 'la demande traitée disparaît');
  const profil = (await call(ana, 'GET', `/profiles/${bob.toUpperCase()}`)).body;
  assert.equal(profil.id, bob);
  assert.deepEqual([profil.statut, profil.nombreAmis, profil.stats.niveau, profil.historique], ['en-ligne', 1, 1, []]);

  const gameId = await solo(bob);
  const game = await connect(bob, `gameId=${gameId}`);
  await pause(60);
  assert.equal(a.last('presence').statut, 'en-partie');
  game.ws.close();
  b.ws.close();
  await pause(300);
  assert.equal(a.last('presence').statut, 'hors-ligne');
  a.ws.close();
});

test('messages : entre amis seulement, historique gardé, lecture réservée aux membres', { skip }, async () => {
  const [a, b, d] = [await social(ana), await social(bob), await social(dan)];
  const evil = '<img src=x onerror=alert(1)>';
  a.send({ type: 'chat_send', to: bob, text: evil, ref: 'r1' });
  await pause(150);
  assert.equal(b.last('message').message.texte, evil, 'transmis tel quel, échappé à l’affichage');
  assert.equal(b.last('message').message.auteur, ana);
  const id = a.last('chat_sent').conversationId;
  assert.equal(b.last('message').conversation.nonLus, 1);
  b.send({ type: 'chat_read', conversationId: id, lastId: b.last('message').message.id });
  await pause(60);
  assert.equal((await call(bob, 'GET', '/social')).body.conversations[0].nonLus, 0);
  assert.equal((await call(bob, 'GET', `/conversations/${id}/messages`)).body.messages.length, 1);

  assert.deepEqual((await call(dan, 'GET', `/conversations/${id}/messages`)).body.messages, [], 'un étranger ne lit rien');
  d.send({ type: 'chat_send', conversationId: id, text: 'coucou' });
  await pause(80);
  assert.equal(d.last('chat_sent').ok, false);
  d.send({ type: 'chat_send', to: ana, text: 'coucou' });
  await pause(80);
  assert.equal(d.last('chat_sent').ok, false, 'pas ami, pas de message');
  for (const bad of ['', 'x'.repeat(501), null, { a: 1 }]) {
    a.send({ type: 'chat_send', to: bob, text: bad });
    await pause(40);
    assert.equal(a.last('chat_sent').ok, false);
  }
  for (const link of [a, b, d]) link.ws.close();
});

test('groupe : seuls les amis y entrent, un bloqué n’est plus entendu', { skip }, async () => {
  await befriend(ana, cleo);
  const { body } = await call(ana, 'POST', '/conversations', { titre: 'La Garde', membres: [bob, cleo, dan] });
  assert.equal(body.conversation.membres.length, 3, 'Dan n’est pas un ami : il n’est pas ajouté');
  const { id } = body.conversation;
  const [a, b, c] = [await social(ana), await social(bob), await social(cleo)];
  c.send({ type: 'chat_send', conversationId: id, text: 'présente' });
  await pause(120);
  assert.ok(a.last('message') && b.last('message'));
  const [added] = (await call(bob, 'GET', '/social')).body.notifications;
  assert.deepEqual([added.type, added.ref, added.titre, added.lue], ['groupe', id, 'La Garde', false], 'gardée même hors ligne');

  assert.equal((await call(bob, 'POST', `/friends/${cleo}/block`, {})).status, 200);
  c.send({ type: 'chat_send', conversationId: id, text: 'tu m’entends ?' });
  await pause(120);
  assert.equal(a.last('message').message.texte, 'tu m’entends ?');
  assert.equal(b.last('message').message.texte, 'présente');
  assert.equal((await call(bob, 'GET', `/conversations/${id}/messages`)).body.messages.length, 0);
  assert.equal((await call(cleo, 'POST', '/friends', { userId: bob })).status, 404, 'le blocage reste discret');
  assert.ok(!(await call(cleo, 'GET', `/players?q=${bob}`)).body.joueurs.length);
  assert.equal((await call(bob, 'POST', `/conversations/${id}/leave`, {})).status, 200);
  const after = (await call(bob, 'GET', '/social')).body;
  assert.deepEqual([after.conversations.some((x) => x.id === id), after.notifications], [false, []]);
  for (const link of [a, b, c]) link.ws.close();
});

test('invitation : un ami entre sans mot de passe, les autres non', { skip }, async () => {
  for (const id of [ana, bob]) await quit(id);
  const { body: game } = await call(ana, 'POST', '/games', { mode: 'cooperatif', maxPlayers: 2, visibilite: 'prive', password: 'sésame' });
  assert.equal((await call(ana, 'POST', '/invitations', { gameId: game.gameId, userId: dan })).status, 403);
  assert.equal((await call(dan, 'POST', '/invitations', { gameId: game.gameId, userId: ana })).status, 404);
  const b = await social(bob);
  assert.equal((await call(ana, 'POST', '/invitations', { gameId: game.gameId, userId: bob })).body.enLigne, true);
  await pause(60);
  assert.equal(b.last('social_state').invitations[0].gameId, game.gameId);
  assert.equal(b.last('notification').notification.ref, game.gameId);
  assert.equal((await call(dan, 'POST', `/invitations/${game.gameId}/accept`, {})).status, 404);
  assert.equal((await call(bob, 'POST', `/invitations/${game.gameId}/accept`, {})).status, 200);
  assert.equal((await call(bob, 'POST', `/invitations/${game.gameId}/accept`, {})).status, 404, 'une invitation sert une fois');
  assert.ok(!b.last('social_state').notifications.some((n) => n.type === 'invitation'));
  assert.equal((await call(ana, 'POST', '/invitations', { gameId: game.gameId, userId: cleo })).status, 400, 'la table est pleine');
  b.ws.close();
});

test('exclu du lobby : seule une invitation de l’hôte rouvre la porte', { skip }, async () => {
  for (const id of [ana, bob, cleo]) await quit(id);
  await call(bob, 'POST', `/friends/${cleo}/unblock`, {});
  await befriend(bob, cleo);
  const { body: game } = await call(ana, 'POST', '/games', { mode: 'cooperatif', maxPlayers: 4 });
  await call(cleo, 'POST', `/games/${game.gameId}/join`, {});
  await call(ana, 'POST', '/invitations', { gameId: game.gameId, userId: bob });
  await call(bob, 'POST', `/games/${game.gameId}/join`, {});
  const a = await connect(ana, `gameId=${game.gameId}`);
  a.send({ type: 'lobby_kick', userId: bob });
  await pause(120);
  assert.equal((await call(bob, 'POST', `/invitations/${game.gameId}/accept`, {})).status, 404, 'l’ancienne invitation ne sert plus');
  assert.equal((await call(bob, 'POST', `/games/${game.gameId}/join`, {})).status, 403);
  assert.equal((await call(cleo, 'POST', '/invitations', { gameId: game.gameId, userId: bob })).status, 403);
  assert.equal((await call(ana, 'POST', '/invitations', { gameId: game.gameId, userId: bob })).status, 200);
  assert.equal((await call(bob, 'POST', `/invitations/${game.gameId}/accept`, {})).status, 200);
  a.ws.close();
  for (const id of [ana, bob, cleo]) await quit(id);
});

test('équipe : chacun peut sauvegarder, et la sauvegarde lui appartient', { skip }, async () => {
  for (const id of [ana, bob]) await quit(id);
  const { body: game } = await call(ana, 'POST', '/games', { mode: 'cooperatif', maxPlayers: 3 });
  await call(bob, 'POST', `/games/${game.gameId}/join`, {});
  const [a, b] = [await connect(ana, `gameId=${game.gameId}`), await connect(bob, `gameId=${game.gameId}`)];
  for (const link of [a, b]) link.send({ type: 'lobby_ready', ready: true });
  await pause(80);
  a.send({ type: 'lobby_start' });
  await pause(120);
  b.send({ type: 'save', name: 'à moi' });
  await pause(80);
  assert.equal(b.last('save_result').ok, true, 'même sans être l’hôte');
  assert.equal(b.last('save_result').save.resume.joueurs.length, 2);
  a.send({ type: 'save' });
  await pause(120);
  assert.equal(a.last('save_result').save.nom, 'Place de Lancélion, tour 1');
  const names = async (id) => (await call(id, 'GET', '/saves')).body.sauvegardes.filter((s) => s.gameId === game.gameId && s.type === 'manuelle').map((s) => s.nom);
  assert.deepEqual([await names(ana), await names(bob)], [['Place de Lancélion, tour 1'], ['à moi']]);

  assert.equal((await call(cleo, 'POST', `/games/${game.gameId}/join`, {})).status, 400);
  const autos = async (id) => (await call(id, 'GET', '/saves')).body.sauvegardes.filter((s) => s.gameId === game.gameId && s.type === 'auto').length;
  assert.equal(await autos(ana), 1);
  // Seul à la table, on peut encore sauvegarder ; partir en dernier efface la sauvegarde automatique.
  await quit(ana);
  b.send({ type: 'save', name: 'seul' });
  await pause(150);
  assert.equal(b.last('save_result').ok, true);
  await quit(bob);
  await pause(80);
  assert.deepEqual([await autos(ana), await autos(bob), await names(bob)], [0, 0, ['seul', 'à moi']]);
  for (const link of [a, b]) link.ws.close();
});

test('reprise : un lobby, deux joueurs au moins, et chacun retrouve l’état sauvegardé', { skip }, async () => {
  const store = require('../src/game/sessionStore');
  const items = (id, gameId) => store.getPlayer(gameId, id).playerStats.inventory.map((i) => i.id);
  await befriend(eve, gus);
  const { body: game } = await call(fay, 'POST', '/games', { mode: 'cooperatif', maxPlayers: 3 });
  await call(eve, 'POST', `/games/${game.gameId}/join`, {});
  const [f, e] = [await connect(fay, `gameId=${game.gameId}`), await connect(eve, `gameId=${game.gameId}`)];
  f.send({ type: 'lobby_pick', personnageId: 'morvan' });
  e.send({ type: 'lobby_pick', personnageId: 'brianne' });
  for (const link of [f, e]) link.send({ type: 'lobby_ready', ready: true });
  await pause(80);
  f.send({ type: 'lobby_start' });
  await pause(120);
  f.send({ type: 'action', message: 'je vais à la forge' });
  await pause(200);
  // Fay obtient un objet rare, Eve sauvegarde, puis Fay le perd.
  store.getPlayer(game.gameId, fay).playerStats.inventory.push(store.toItem('langue-dragon'));
  e.send({ type: 'save', name: 'La langue en poche' });
  await pause(150);
  const { save } = e.last('save_result');
  assert.deepEqual(save.resume.joueurs.find((j) => j.id === fay).lieu, 'Forge de Lancélion');
  store.getPlayer(game.gameId, fay).playerStats.inventory.pop();
  f.send({ type: 'action', message: 'je vais à la place' });
  await pause(200);
  for (const id of [fay, eve]) await quit(id);

  // Eve reprend seule : rien ne démarre tant qu'il manque un deuxième joueur.
  const fs = await social(fay);
  const { status, body: again } = await call(eve, 'POST', `/saves/${save.id}/load`, {});
  assert.deepEqual([status, again.started, again.maxPlayers, again.visibilite, again.reprise], [200, false, 2, 'prive', true]);
  assert.equal(JSON.stringify(again).includes('playerStats'), false, 'le contenu de la sauvegarde reste au serveur');
  await pause(100);
  assert.equal(fs.last('social_state').invitations[0].gameId, again.gameId, 'l’ancienne joueuse est prévenue');
  let e2 = await connect(eve, `gameId=${again.gameId}`);
  e2.send({ type: 'lobby_ready', ready: true });
  e2.send({ type: 'lobby_start' });
  await pause(100);
  assert.match(e2.last('error').text, /at least 2/);
  const { reprise, players } = e2.last('lobby_state');
  assert.equal(players[0].place, eve, 'elle retrouve son personnage d’office');
  assert.deepEqual(reprise.places.find((p) => p.id === fay).objets.at(-1), store.toItem('langue-dragon').name);

  // Gus n'y était pas : invité, il prend le personnage de Fay tel qu'il était.
  assert.equal((await call(gus, 'POST', `/games/${again.gameId}/join`, {})).status, 403);
  await call(eve, 'POST', '/invitations', { gameId: again.gameId, userId: gus });
  assert.equal((await call(gus, 'POST', `/invitations/${again.gameId}/accept`, {})).status, 200);
  const g = await connect(gus, `gameId=${again.gameId}`);
  g.send({ type: 'lobby_ready', ready: true });
  await pause(60);
  assert.match(g.last('error').text, /Choisis/);
  g.send({ type: 'lobby_pick', place: eve });
  await pause(60);
  assert.match(g.last('error').text, /already taken/);
  g.send({ type: 'lobby_pick', place: fay });
  g.send({ type: 'lobby_ready', ready: true });
  await pause(60);
  e2.send({ type: 'lobby_start' });
  await pause(120);
  g.send({ type: 'turn_sync' });
  await pause(80);
  assert.equal(g.last('player_state').location, 'forge');
  assert.equal(g.last('player_state').fiche.nom, 'Morvan');
  assert.ok(items(gus, again.gameId).includes('langue-dragon'), 'l’objet perdu ensuite est de retour');
  assert.equal(e2.last('player_state')?.location ?? 'place-village', 'place-village');
  // Sa place est prise, et la partie est lancée : Fay ne peut plus la rejoindre.
  assert.equal((await call(fay, 'POST', `/games/${again.gameId}/join`, {})).status, 400);
  for (const id of [eve, gus]) await quit(id);

  // Deuxième reprise : cette fois Fay revient et récupère son personnage des mains de Gus.
  const { body: third } = await call(eve, 'POST', `/saves/${save.id}/load`, {});
  e2 = await connect(eve, `gameId=${third.gameId}`);
  assert.equal((await call(fay, 'POST', `/games/${third.gameId}/join`, {})).status, 200, 'sans mot de passe ni invitation');
  const f2 = await connect(fay, `gameId=${third.gameId}`);
  f2.send({ type: 'lobby_sync' });
  await pause(60);
  assert.equal(f2.last('lobby_state').players.find((p) => p.id === fay).place, fay);
  f2.send({ type: 'lobby_pick', place: eve });
  await pause(60);
  assert.match(f2.last('error').text, /propre personnage/);
  for (const id of [eve, fay]) await quit(id);
  for (const link of [fs, f2, e2, g]) link.ws.close();
});

test('fin de partie : inscrite une seule fois au profil', { skip }, async () => {
  const gameId = await solo(dan);
  const store = require('../src/game/sessionStore');
  store.getPlayer(gameId, dan).playerStats.inventory.push(store.toItem('langue-dragon'));
  let game = await connect(dan, `gameId=${gameId}`);
  game.send({ type: 'save', name: 'avant la fin' });
  await pause(120);
  const { save } = game.last('save_result');
  for (let n = 0; n < 2; n += 1) {
    game.send({ type: 'action', message: 'je vais au château' });
    await pause(200);
    game.send({ type: 'action', message: 'je donne la langue au roi' });
    await pause(400);
    assert.equal(game.last('game_end').resultat, 'victoire');
    const { body } = await call(dan, 'GET', '/me');
    assert.deepEqual([body.stats.parties, body.stats.victoires, body.stats.xp, body.stats.niveau], [1, 1, 500, 2]);
    assert.equal(body.historique[0].personnage, 'Sire Arthur');
    const { status, body: again } = await call(dan, 'POST', `/saves/${save.id}/load`, {});
    assert.equal(status, 200);
    game = await connect(dan, `gameId=${again.gameId}`);
  }
  // Classement et détail : ses joueurs et leurs amis voient la partie, les autres non.
  const ranking = (await call(dan, 'GET', '/leaderboard')).body.joueurs;
  assert.deepEqual([ranking.find((j) => j.id === dan).victoires, ranking.some((j) => j.id === cleo)], [1, false], 'un compte sans partie n’est pas exposé');
  const [{ id: matchId }] = (await call(dan, 'GET', '/me')).body.historique;
  const { joueurs } = (await call(dan, 'GET', `/matches/${matchId}`)).body;
  assert.deepEqual([joueurs.length, joueurs[0].pseudo, joueurs[0].classe], [1, dan, 'Chevalier']);
  assert.equal((await call(eve, 'GET', `/matches/${matchId}`)).status, 404);
  assert.equal((await call(eve, 'GET', '/matches/abc')).status, 404);
  game.ws.close();
});

test('avatar: upload, display everywhere, removal', { skip }, async () => {
  const image = require('./avatarSample').jpeg(256, 256).toString('base64');
  await call(dan, 'POST', `/friends/${eve}/remove`, {});
  await befriend(dan, eve);
  const e = await social(eve);
  const avatarOf = async (id) => (await call(eve, 'GET', `/profiles/${id}`)).body.avatar;
  assert.equal(await avatarOf(dan), null, 'default avatar');
  assert.equal((await call(dan, 'POST', '/me/avatar', { image: 'bm90IGFuIGltYWdl' })).status, 400);
  assert.equal((await call(dan, 'POST', '/me/avatar', { image })).status, 200);
  await pause(60);
  const url = await avatarOf(dan);
  assert.match(url, new RegExp(`^/api/game/avatars/${dan}\\?v=\\d+$`));
  assert.equal(e.last('social_state').amis.find((f) => f.id === dan).avatar, url, 'friends see it live');
  const ranking = (await call(eve, 'GET', '/leaderboard')).body.joueurs;
  assert.equal(ranking.find((p) => p.id === dan).avatar, url);

  const get = (id, headers) => fetch(`http://127.0.0.1:${port}/avatars/${id}`, { headers });
  const res = await get(dan, { Cookie: cookie(eve) });
  assert.deepEqual([res.status, res.headers.get('content-type')], [200, 'image/jpeg']);
  assert.equal(Buffer.from(await res.arrayBuffer()).toString('base64'), image);
  assert.equal((await get(dan)).status, 401, 'signed-in players only');
  assert.equal((await get(eve, { Cookie: cookie(dan) })).status, 404);

  assert.equal((await call(dan, 'POST', '/me/avatar/delete', {})).status, 200);
  assert.equal(await avatarOf(dan), null);
  e.ws.close();
});

test('rename: the profile follows the name of the session, and friends see it live', { skip }, async () => {
  const e = await social(eve);
  const renamed = `new${dan}`;
  const token = jwt.sign({ type: 'access', username: renamed }, privateKey, { algorithm: 'RS256', issuer: 'auth', audience: 'rpg', subject: dan, expiresIn: 600 });
  const res = await fetch(`http://127.0.0.1:${port}/me`, { headers: { Cookie: `access_token=${token}` } });
  assert.equal((await res.json()).pseudo, renamed);
  await pause(60);
  assert.equal(e.last('social_state').amis.find((f) => f.id === dan).pseudo, renamed);
  e.ws.close();
});
