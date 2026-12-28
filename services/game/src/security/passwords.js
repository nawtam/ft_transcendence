/**
 * Mots de passe des parties privées : scrypt, avec un sel par partie.
 *
 * Les parties créées avant ce changement ont une empreinte SHA-256 sans sel.
 * Elles restent utilisables, et l'empreinte est remplacée au premier bon mot
 * de passe (voir needsRehash).
 */
const { createHash, randomBytes, scrypt, timingSafeEqual } = require('crypto');
const { promisify } = require('util');

const scryptAsync = promisify(scrypt);
const KEY_LENGTH = 32;

async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, KEY_LENGTH);
  return `scrypt$${salt.toString('base64url')}$${key.toString('base64url')}`;
}

function sameBytes(a, b) {
  return a.length === b.length && timingSafeEqual(a, b);
}

async function verifyPassword(password, stored) {
  if (typeof stored !== 'string' || !stored) return false;
  if (!stored.startsWith('scrypt$')) {
    const legacy = createHash('sha256').update(password).digest();
    return sameBytes(legacy, Buffer.from(stored, 'hex'));
  }
  const [, salt, key] = stored.split('$');
  const computed = await scryptAsync(password, Buffer.from(salt, 'base64url'), KEY_LENGTH);
  return sameBytes(computed, Buffer.from(key, 'base64url'));
}

function needsRehash(stored) {
  return !String(stored).startsWith('scrypt$');
}

module.exports = { hashPassword, verifyPassword, needsRehash };
