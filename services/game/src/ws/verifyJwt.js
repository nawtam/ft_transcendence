const fs = require('fs');
const jwt = require('jsonwebtoken');

const ACCESS_COOKIE = 'access_token';

let publicKey = null;

/** Clé publique lue dans Vault au démarrage (voir vaultClient.js). */
function setPublicKey(pem) {
  publicKey = pem;
}

function loadPublicKey() {
  if (publicKey) return publicKey;
  if (process.env.JWT_PUBLIC_KEY) {
    publicKey = process.env.JWT_PUBLIC_KEY.replace(/\\n/g, '\n');
  } else if (process.env.JWT_PUBLIC_KEY_FILE) {
    publicKey = fs.readFileSync(process.env.JWT_PUBLIC_KEY_FILE, 'utf8');
  } else {
    throw new Error('JWT_PUBLIC_KEY or JWT_PUBLIC_KEY_FILE not configured.');
  }
  return publicKey;
}

/** Contournement de la connexion, pour le développement uniquement. */
function isJwtSkipped() {
  return process.env.SKIP_JWT === '1' && process.env.NODE_ENV !== 'production';
}

function getCookie(header, name) {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return rest.join('=');
  }
  return null;
}

function verifyAccessToken(token) {
  if (!token) {
    return { ok: false, error: 'Missing access token.' };
  }
  try {
    const payload = jwt.verify(token, loadPublicKey(), {
      algorithms: ['RS256'],
      issuer: process.env.JWT_ISSUER || 'auth',
      audience: process.env.JWT_AUDIENCE || 'rpg',
    });
    if (payload.type !== 'access' || !payload.sub || !payload.exp) {
      return { ok: false, error: 'Invalid token type.' };
    }
    return { ok: true, user: payload };
  } catch {
    return { ok: false, error: 'Invalid or expired token.' };
  }
}

/** Paramètres de l'URL, ou null si elle est mal formée (new URL lève sinon). */
function parseParams(url) {
  try {
    return new URL(url, 'http://localhost').searchParams;
  } catch {
    return null;
  }
}

// Le jeton n'est accepté que dans le cookie : dans l'URL, il finirait dans les
// journaux du gateway et l'historique du navigateur.
function verifyJwtFromUrl(url, cookieHeader = '') {
  const params = parseParams(url);
  if (!params) return { ok: false, error: 'Invalid URL.' };
  const auth = verifyAccessToken(getCookie(cookieHeader, ACCESS_COOKIE));
  if (!auth.ok) return auth;
  return { ok: true, user: auth.user, gameId: params.get('gameId') || '' };
}

function verifyJwtFromRequest(req) {
  const header = req.headers?.authorization || '';
  const bearer = header.startsWith('Bearer ') ? header.slice(7) : null;
  const token = bearer || getCookie(req.headers?.cookie || '', ACCESS_COOKIE);
  return verifyAccessToken(token);
}

module.exports = {
  verifyJwtFromUrl,
  verifyJwtFromRequest,
  verifyAccessToken,
  parseParams,
  isJwtSkipped,
  setPublicKey,
};
