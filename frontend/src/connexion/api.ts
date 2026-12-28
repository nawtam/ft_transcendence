import { fetchAvecSession } from '../context/authSession';

const BASE = '/api/game';

// Réponses du serveur restées en anglais : l'écran, lui, parle français.
const TRADUCTIONS: Record<string, string> = {
  'Game not found.': 'Cette partie n’existe plus.',
  'Game is full.': 'La partie est complète.',
  'Invalid password.': 'Mot de passe incorrect.',
  'Not a member of this game.': 'Tu ne fais pas partie de cette table.',
  'Not your turn.': 'Ce n’est pas ton tour.',
  'Game has not started.': 'La partie n’a pas commencé.',
  'A turn is already being resolved.': 'Une action est déjà en cours.',
};

export const traduire = (message: string) => TRADUCTIONS[message] ?? message;

/**
 * Le pare-feu du gateway prend une apostrophe droite dans un formulaire pour une
 * injection SQL. L'apostrophe typographique passe, et elle est plus jolie.
 */
export const typographier = (texte: string) => texte.replace(/'/g, '’').trim();

async function lire<T>(res: Response): Promise<T> {
  const corps = await res.json().catch(() => null);
  if (!res.ok) {
    const secours = res.status >= 500 ? 'Le serveur de jeu ne répond pas. Réessaie dans un instant.' : 'Demande refusée.';
    throw new Error(traduire(corps?.error || secours));
  }
  return corps as T;
}

export const lireApi = async <T>(chemin: string) => lire<T>(await fetchAvecSession(BASE + chemin));

/** Le pare-feu n'accepte que GET et POST : toute modification passe par ici. */
export const envoyerApi = async <T = { ok: boolean }>(chemin: string, corps: object = {}) =>
  lire<T>(
    await fetchAvecSession(BASE + chemin, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corps),
    }),
  );

export const messageErreur = (err: unknown, secours = 'Une erreur est survenue.') =>
  err instanceof Error && err.message ? err.message : secours;
