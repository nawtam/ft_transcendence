import type { Preferences, Titre } from './types';
import { ErreurApi, PasEncoreBranche, apiFetch, appelerJeu, lireErreur } from './client';
import { etatMoi, nomTitre, titres } from './donneesFictives';
import { getProfil, getSucces } from './joueurs';
import { resizeAvatar } from '../utils/resizeAvatar';


// GET /api/auth/me/title
export async function getMonTitre(): Promise<string> {
  return nomTitre(etatMoi.titreId);
}

// GET /api/auth/me/titles
export async function getTitres(pseudo: string): Promise<Titre[]> {
  const profil = await getProfil(pseudo);
  const succes = profil ? getSucces(profil) : [];
  return titres.map(({ id, nom, succesId }) => {
    const requis = succes.find((s) => s.id === succesId);
    return {
      id,
      nom,
      debloque: !succesId || Boolean(requis?.debloque),
      condition: requis ? requis.description : 'Offert à tous les joueurs.',
    };
  });
}

// PUT /api/auth/me/title  { titleId }
export async function choisirTitre(titreId: string): Promise<string> {
  etatMoi.titreId = titreId;
  return nomTitre(titreId);
}

// GET /api/auth/me/preferences
export async function getPreferences(): Promise<Preferences> {
  return { ...etatMoi.preferences };
}

// PATCH /api/auth/me/preferences
export async function enregistrerPreferences(changement: Partial<Preferences>): Promise<Preferences> {
  Object.assign(etatMoi.preferences, changement);
  return { ...etatMoi.preferences };
}



/** Renames the signed-in player. The auth service also renews the session, which holds the name. */
export async function changeUsername(username: string): Promise<void> {
  const res = await apiFetch('/api/auth/me/username', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username }),
  });
  if (!res.ok) throw new ErreurApi(await lireErreur(res), res.status);
  // The game service copies the new name from the session. If it is down, it will do so on the next visit.
  await appelerJeu('/me').catch(() => undefined);
}

/** Replaces the avatar. Every open page receives the new one through the live channel. */
export async function uploadAvatar(file: File): Promise<void> {
  await appelerJeu('/me/avatar', { image: await resizeAvatar(file) });
}

export async function removeAvatar(): Promise<void> {
  await appelerJeu('/me/avatar/delete', {});
}

// PATCH /api/auth/me  { email, password }
export async function changerEmail(_email: string, _motDePasse: string): Promise<void> {
  throw new PasEncoreBranche();
}

// POST /api/auth/me/password  { currentPassword, newPassword }
export async function changerMotDePasse(_actuel: string, _nouveau: string): Promise<void> {
  throw new PasEncoreBranche();
}

// DELETE /api/auth/me  { password }
export async function supprimerCompte(_motDePasse: string): Promise<void> {
  throw new PasEncoreBranche();
}
