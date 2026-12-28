export interface Moi {
  id: string;
  username: string;
}

interface Session {
  user: { id: number; username: string } | null;
  expires_in: number;
  retry: boolean;
}

// On renouvelle un peu avant l'expiration (15 min) : attendre un refus du serveur
// afficherait une erreur dans la console du navigateur.
const MARGE_MS = 60_000;
let expireA = 0;
let enCours: Promise<Moi | null> | null = null;

async function demanderSession(essais = 3): Promise<Moi | null> {
  const res = await fetch('/api/auth/session', { method: 'POST', credentials: 'include' });
  if (!res.ok) return null;
  const session: Session = await res.json();
  if (session.retry && essais > 1) {
    // Un autre onglet vient de renouveler la session : ses cookies arrivent.
    await new Promise((suite) => window.setTimeout(suite, 300));
    return demanderSession(essais - 1);
  }
  expireA = session.user ? Date.now() + session.expires_in * 1000 : 0;
  return session.user ? { id: String(session.user.id), username: session.user.username } : null;
}

/** Le compte connecté, ou null. Une seule demande à la fois : chaque jeton ne sert qu'une fois. */
export function ensureMoi(): Promise<Moi | null> {
  enCours ??= demanderSession()
    .catch(() => null)
    .finally(() => {
      enCours = null;
    });
  return enCours;
}

export async function getMoi(): Promise<Moi> {
  const moi = await ensureMoi();
  if (!moi) throw new Error('Session expirée : reconnecte-toi.');
  return moi;
}

export const refreshSession = async () => (await ensureMoi()) !== null;

/** fetch qui renouvelle d'abord la session si elle est sur le point d'expirer. */
export async function fetchAvecSession(url: string, options: RequestInit = {}): Promise<Response> {
  const complet: RequestInit = { credentials: 'include', ...options };
  if (Date.now() > expireA - MARGE_MS) await ensureMoi();
  const res = await fetch(url, complet);
  if (res.status !== 401) return res;
  await ensureMoi();
  return fetch(url, complet);
}

export async function logout(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
  expireA = 0;
}
