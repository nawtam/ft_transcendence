export interface Moi {
  id: string;
  username: string;
  email: string;
  creeLe: string | null;
}

export async function getMoi(): Promise<Moi> {
  const res = await fetch('/api/auth/me', { credentials: 'include' });
  if (!res.ok) throw new Error('Non connecté');
  const data = await res.json();
  return {
    id: String(data.id),
    username: data.username,
    email: data.email ?? '',
    creeLe: data.created_at ?? null,
  };
}

// Le jeton de renouvellement ne sert qu'une fois : si deux appels partent en même temps, le second est refusé et le serveur efface les cookies (le joueur est déconnecté). On partage donc une seule requête entre tous les appelants.
let renouvellementEnCours: Promise<boolean> | null = null;

export function refreshSession(): Promise<boolean> {
  if (!renouvellementEnCours) {
    renouvellementEnCours = fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        renouvellementEnCours = null;
      });
  }
  return renouvellementEnCours;
}

export async function ensureMoi(): Promise<Moi | null> {
  try {
    return await getMoi();
  } catch {
    if (!(await refreshSession())) return null;
    try {
      return await getMoi();
    } catch {
      return null;
    }
  }
}

export async function logout(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
}
