// Règles de sécurité du service game, sans base ni IA.   npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const jwt = require('jsonwebtoken');

const { createLimiter } = require('../src/security/rateLimit');
const { cleanText, validateNewGame, validatePick } = require('../src/security/validate');
const { hashPassword, verifyPassword, needsRehash } = require('../src/security/passwords');
const { isAllowedOrigin } = require('../src/security/origin');
const { verifyAccessToken, verifyJwtFromUrl, isJwtSkipped, setPublicKey } = require('../src/ws/verifyJwt');
const { loadSecrets } = require('../src/vaultClient');

const pair = () => crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

test('limiteur : bloque au plafond, par clé, puis se libère', async () => {
  const limiter = createLimiter({ max: 2, windowMs: 60 });
  assert.ok(limiter.take('a').ok && limiter.take('a').ok);
  const refused = limiter.take('a');
  assert.equal(refused.ok, false);
  assert.ok(refused.retryAfter >= 1);
  assert.ok(limiter.take('b').ok, 'un autre joueur n’est pas touché');
  await new Promise((r) => setTimeout(r, 80));
  assert.ok(limiter.take('a').ok);
});

test('texte : caractères invisibles retirés, longueur et type vérifiés', () => {
  assert.equal(cleanText('  salut\u0000\u202etoi\n', 20), 'salut toi');
  assert.equal(cleanText('x'.repeat(21), 20), null);
  for (const value of [null, undefined, 12, {}, [], '   ']) assert.equal(cleanText(value, 20), null);
});

test('création de partie : valeurs hors limites refusées', () => {
  const base = { mode: 'cooperatif', maxPlayers: 4 };
  assert.ok(validateNewGame(base).ok);
  for (const bad of [
    { mode: '__proto__' }, { ...base, maxPlayers: 1e9 }, { ...base, maxPlayers: 2.5 }, { ...base, titre: { a: 1 } },
    { ...base, titre: 'x'.repeat(61) }, { ...base, universeId: '../../etc' },
    { ...base, visibilite: 'prive', password: 'abc' },
  ]) assert.equal(validateNewGame(bad).ok, false, JSON.stringify(bad));
  assert.equal(validateNewGame(null).value.mode, 'solo');
  assert.equal(validatePick({ a: 1 }).ok, false);
});

test('mots de passe de partie : sel, vérification, anciennes empreintes', async () => {
  const [a, b] = [await hashPassword('sésame'), await hashPassword('sésame')];
  assert.notEqual(a, b);
  assert.ok(await verifyPassword('sésame', a));
  assert.equal(await verifyPassword('Sésame', a), false);
  const legacy = crypto.createHash('sha256').update('vieux').digest('hex');
  assert.ok(await verifyPassword('vieux', legacy));
  assert.ok(needsRehash(legacy) && !needsRehash(a));
  assert.equal(await verifyPassword('', null), false);
});

test('origine : un autre site est refusé', () => {
  const headers = { host: 'game', 'x-forwarded-host': 'localhost:2026' };
  const check = (origin) => isAllowedOrigin({ headers: { ...headers, origin } });
  assert.ok(check('https://localhost:2026'));
  assert.ok(check(undefined));
  for (const bad of ['https://pirate.example', 'https://localhost:2026.pirate.example', 'null', 'nimporte']) assert.equal(check(bad), false, bad);
});

test('jetons : faux, expirés, détournés ou placés dans l’URL refusés', () => {
  const [good, other] = [pair(), pair()];
  setPublicKey(good.publicKey);
  const options = { algorithm: 'RS256', issuer: 'auth', audience: 'rpg', expiresIn: 60, subject: '7' };
  const claims = { type: 'access', username: 'a' };
  const valid = jwt.sign(claims, good.privateKey, options);
  assert.equal(verifyAccessToken(valid).user.sub, '7');

  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const body = { ...claims, sub: '1', iss: 'auth', aud: 'rpg', exp: Math.floor(Date.now() / 1000) + 60 };
  const head = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(body)}`;
  const confusion = `${head}.${crypto.createHmac('sha256', good.publicKey).update(head).digest('base64url')}`;
  const refused = {
    'autre clé': jwt.sign(claims, other.privateKey, options),
    'sans signature': `${b64({ alg: 'none' })}.${b64(body)}.`,
    'clé publique utilisée comme secret': confusion,
    'autre destinataire': jwt.sign(claims, good.privateKey, { ...options, audience: 'autre' }),
    expiré: jwt.sign(claims, good.privateKey, { ...options, expiresIn: -10 }),
    'jeton de renouvellement': jwt.sign({ type: 'refresh' }, good.privateKey, options),
    vide: '',
  };
  for (const [name, token] of Object.entries(refused)) assert.equal(verifyAccessToken(token).ok, false, name);

  assert.ok(verifyJwtFromUrl('/?gameId=g', `access_token=${valid}`).ok);
  assert.equal(verifyJwtFromUrl(`/?gameId=g&token=${valid}`, '').ok, false);
  assert.equal(verifyJwtFromUrl('//[', `access_token=${valid}`).ok, false);
});

test('SKIP_JWT est sans effet en production', () => {
  const before = { ...process.env };
  process.env.SKIP_JWT = '1';
  process.env.NODE_ENV = 'development';
  assert.equal(isJwtSkipped(), true);
  process.env.NODE_ENV = 'production';
  assert.equal(isJwtSkipped(), false);
  process.env = before;
});

test('Vault : secrets lus avec l’AppRole, puis jeton révoqué', async (t) => {
  const calls = [];
  const vault = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => {
      calls.push(`${req.method} ${req.url}`);
      const reply = (code, data) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
      if (req.url === '/v1/auth/approle/login') {
        const { role_id: role, secret_id: secret } = JSON.parse(body);
        return role === 'role' && secret === 'secret' ? reply(200, { auth: { client_token: 'jeton' } }) : reply(400, {});
      }
      if (req.headers['x-vault-token'] !== 'jeton') return reply(403, {});
      if (req.url === '/v1/secret/data/game/config') return reply(200, { data: { data: { pg_password: 'mdp' } } });
      if (req.url === '/v1/secret/data/game/jwt') return reply(200, { data: { data: { public_key: 'cle' } } });
      return reply(200, {});
    });
  });
  await new Promise((r) => vault.listen(0, '127.0.0.1', r));
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'vault-'));
  const file = path.join(folder, 'secret_id');
  t.after(() => { vault.close(); fs.rmSync(folder, { recursive: true }); });
  const env = { VAULT_ADDR: `http://127.0.0.1:${vault.address().port}`, VAULT_ROLE_ID: 'role', VAULT_SECRET_ID_FILE: file };

  fs.writeFileSync(file, 'secret\n');
  assert.deepEqual(await loadSecrets(env), { pgPassword: 'mdp', publicKey: 'cle' });
  assert.equal(calls.at(-1), 'POST /v1/auth/token/revoke-self');
  fs.writeFileSync(file, 'mauvais');
  await assert.rejects(loadSecrets(env));
  assert.equal(await loadSecrets({}), null);
});

test('avatar: only a small 256 x 256 JPEG is accepted', () => {
  const { decodeAvatar, MAX_AVATAR_BYTES } = require('../src/security/avatar');
  const { jpeg } = require('./avatarSample');
  const good = jpeg(256, 256);
  assert.deepEqual(decodeAvatar(good.toString('base64')), good);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const heavy = Buffer.concat([good, Buffer.alloc(MAX_AVATAR_BYTES)]);
  const truncated = good.subarray(0, 6);
  for (const bad of [png, heavy, truncated, jpeg(60000, 60000), Buffer.from('<svg onload=alert(1)>')]) {
    assert.equal(decodeAvatar(bad.toString('base64')), null);
  }
  for (const bad of [undefined, null, 42, {}, '', 'not base64!', 'data:image/jpeg;base64,/9j/']) assert.equal(decodeAvatar(bad), null);
});
