import { refreshSession } from '../context/authSession';


// on renouvelle la session puis on rejoue la requête une fois
export async function apiFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const options: RequestInit = { credentials: 'include', ...init };
  const res = await fetch(url, options);
  if (res.status !== 401) return res;
  if (!(await refreshSession())) return res;
  return fetch(url, options);
}


const TRADUCTIONS: Record<string, string> = {
  'Game not found.': "Cette partie n'existe plus.",
  'Game is full.': 'La partie est complète.',
  'Invalid password.': 'Mot de passe incorrect.',
  'Password required for private games.': 'Une partie privée a besoin d’un mot de passe.',
  'Not a member of this game.': "Tu ne fais pas partie de cette partie.",
  'Character already taken.': 'Ce personnage vient d’être pris.',
  'Only the host can start the game.': 'Seul l’hôte peut lancer la partie.',
  'All players must be ready.': 'Tous les joueurs doivent être prêts.',
  'Empty message.': 'Le message est vide.',
};

export function traduireErreur(message: string | undefined | null): string {
  if (!message) return 'Une erreur est survenue.';
  return TRADUCTIONS[message] ?? message;
}

export async function lireErreur(res: Response): Promise<string> {
  if (res.status === 401) return 'Ta session a expiré. Reconnecte-toi.';
  try {
    const body = await res.json();
    return traduireErreur(body.error || body.detail || res.statusText);
  } catch {
    return traduireErreur(res.statusText);
  }
}

// Levée par les actions qui attendent encore leur route côté serveur.
export class PasEncoreBranche extends Error {
  constructor() {
    super("Cette action n'est pas encore branchée au serveur : rien n'a été modifié.");
  }
}
