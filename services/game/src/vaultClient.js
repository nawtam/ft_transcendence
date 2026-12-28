/**
 * Secrets du service game lus dans Vault (facultatif).
 *
 * Actif seulement si VAULT_ROLE_ID est défini. Le service se connecte avec sa
 * propre AppRole (policy vault/policies/game-service.hcl) et lit :
 *   secret/game/config → pg_password     mot de passe de game_user
 *   secret/game/jwt    → public_key      clé publique RS256 (jamais la privée)
 *
 * Sans VAULT_ROLE_ID, rien ne change : les variables d'environnement servent.
 */
const fs = require('fs');
const axios = require('axios');

async function loadSecrets(env = process.env) {
  if (!env.VAULT_ROLE_ID) return null;

  const http = axios.create({ baseURL: env.VAULT_ADDR || 'http://vault:8200', timeout: 10000 });
  const secretId = fs.readFileSync(env.VAULT_SECRET_ID_FILE || '/run/secrets/game_vault_secret_id', 'utf8').trim();

  const login = await http.post('/v1/auth/approle/login', {
    role_id: env.VAULT_ROLE_ID,
    secret_id: secretId,
  });
  const headers = { 'X-Vault-Token': login.data.auth.client_token };

  try {
    const [config, jwt] = await Promise.all([
      http.get('/v1/secret/data/game/config', { headers }),
      http.get('/v1/secret/data/game/jwt', { headers }),
    ]);
    const pgPassword = config.data.data.data.pg_password;
    const publicKey = jwt.data.data.data.public_key;
    if (!pgPassword || !publicKey) throw new Error('pg_password ou public_key absent de Vault');
    return { pgPassword, publicKey };
  } finally {
    // Tout est lu : le jeton ne sert plus, autant ne pas le laisser vivre.
    await http.post('/v1/auth/token/revoke-self', {}, { headers }).catch(() => {});
  }
}

module.exports = { loadSecrets };
