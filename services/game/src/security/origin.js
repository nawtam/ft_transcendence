/**
 * Refuse les requêtes lancées par un autre site.
 *
 * Un navigateur joint toujours l'en-tête Origin aux WebSockets et aux POST. S'il
 * ne correspond pas à l'adresse du jeu, la demande vient d'une autre page qui
 * profite des cookies du joueur. Sans Origin (outil en ligne de commande), il n'y
 * a pas de cookie envoyé à l'insu du joueur : on laisse passer.
 *
 * X-Forwarded-Host est écrit par le gateway ; un site pirate ne peut pas le
 * choisir. ALLOWED_ORIGINS (liste séparée par des virgules) ajoute des adresses.
 */
const extraOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

function isAllowedOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  if (extraOrigins.includes(origin)) return true;
  const expected = req.headers['x-forwarded-host'] || req.headers.host;
  try {
    return new URL(origin).host === expected;
  } catch {
    return false;
  }
}

module.exports = { isAllowedOrigin };
