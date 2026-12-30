import { appelerJeu } from './client';
import type { UniverseId } from '../context/multi/universe';

// Après chaque action, le serveur renvoie le nouvel état social par le canal en direct
// (context/SocialContext), au joueur et à l'autre personne concernée.

// Renvoie le pseudo exact du joueur, ou lève une erreur affichable.
export async function envoyerDemande(pseudo: string): Promise<string> {
  const joueur = await appelerJeu<{ id: string; pseudo: string }>(`/profiles/${encodeURIComponent(pseudo.trim())}`);
  await appelerJeu('/friends', { userId: joueur.id });
  return joueur.pseudo;
}

// Début de pseudo, deux lettres au moins.
export async function chercherJoueurs(debut: string): Promise<string[]> {
  const { joueurs } = await appelerJeu<{ joueurs: { pseudo: string }[] }>(`/players?q=${encodeURIComponent(debut)}`);
  return joueurs.map((joueur) => joueur.pseudo);
}

const agir = (action: string) => async (id: string) => {
  await appelerJeu(`/friends/${encodeURIComponent(id)}/${action}`, {});
};

export const accepterDemande = agir('accept');
// Refuser une demande reçue, ou annuler la sienne
export const supprimerDemande = agir('remove');
export const retirerAmi = agir('remove');
export const bloquerJoueur = agir('block');
export const debloquerJoueur = agir('unblock');

export async function marquerNotificationsLues(): Promise<void> {
  await appelerJeu('/notifications/read', {});
}

export async function inviterDansPartie(amiId: string, gameId: string): Promise<void> {
  await appelerJeu('/invitations', { gameId, userId: amiId });
}

// L'invitation d'un membre de la table remplace le mot de passe.
export async function accepterInvitation(gameId: string) {
  const partie = await appelerJeu<{ gameId: string; universeId: UniverseId | null; enCours: boolean }>(
    `/invitations/${encodeURIComponent(gameId)}/accept`,
    {},
  );
  return { gameId: partie.gameId, universeId: partie.universeId, demarree: partie.enCours };
}

export async function refuserInvitation(gameId: string): Promise<void> {
  await appelerJeu(`/invitations/${encodeURIComponent(gameId)}/decline`, {});
}
