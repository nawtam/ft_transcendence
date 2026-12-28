import type { Demande, JoueurPublic } from './types';
import { etatAmis, joueurPublic, moiOuErreur, publier, trouverJoueur } from './donneesFictives';

// GET /api/social/friends
export async function getAmis(): Promise<JoueurPublic[]> {
  return etatAmis.amis.map(joueurPublic);
}

// GET /api/social/requests
export async function getDemandes(): Promise<Demande[]> {
  return etatAmis.demandes.map(({ id, pseudo, sens, creeLe }) => ({
    id,
    sens,
    creeLe,
    joueur: joueurPublic(pseudo),
  }));
}

// GET /api/social/blocked
export async function getBloques(): Promise<JoueurPublic[]> {
  return etatAmis.bloques.map(joueurPublic);
}

// POST /api/social/requests  { username }
export async function envoyerDemande(pseudo: string): Promise<string> {
  const moi = await moiOuErreur();
  const recherche = pseudo.trim();
  if (recherche.toLowerCase() === moi.username.toLowerCase()) {
    throw new Error("C'est ton propre pseudo.");
  }
  const joueur = trouverJoueur(recherche);
  if (!joueur) throw new Error(`Aucun joueur ne s'appelle « ${recherche} ».`);
  if (etatAmis.amis.includes(joueur.pseudo)) throw new Error(`${joueur.pseudo} est déjà dans tes amis.`);
  if (etatAmis.bloques.includes(joueur.pseudo)) {
    throw new Error(`Tu as bloqué ${joueur.pseudo}. Débloque-le d'abord.`);
  }
  const existante = etatAmis.demandes.find((d) => d.pseudo === joueur.pseudo);
  if (existante?.sens === 'envoyee') throw new Error(`Ta demande à ${joueur.pseudo} est déjà en attente.`);
  if (existante) {
    await accepterDemande(existante.id);
    return joueur.pseudo;
  }
  etatAmis.demandes.push({
    id: `d-${Date.now()}`,
    pseudo: joueur.pseudo,
    sens: 'envoyee',
    creeLe: new Date().toISOString(),
  });
  return joueur.pseudo;
}

// POST /api/social/requests/:id/accept
export async function accepterDemande(id: string): Promise<void> {
  const demande = etatAmis.demandes.find((d) => d.id === id);
  if (!demande) return;
  etatAmis.demandes = etatAmis.demandes.filter((d) => d.id !== id);
  etatAmis.amis.push(demande.pseudo);
}

// DELETE /api/social/requests/:id  (refuser une demande reçue ou annuler la sienne)
export async function supprimerDemande(id: string): Promise<void> {
  etatAmis.demandes = etatAmis.demandes.filter((d) => d.id !== id);
}

// DELETE /api/social/friends/:id
export async function retirerAmi(id: string): Promise<void> {
  etatAmis.amis = etatAmis.amis.filter((pseudo) => joueurPublic(pseudo).id !== id);
}

// POST /api/social/blocked  { userId }
export async function bloquerJoueur(id: string): Promise<void> {
  const { pseudo } = await getJoueurParId(id);
  etatAmis.amis = etatAmis.amis.filter((p) => p !== pseudo);
  etatAmis.demandes = etatAmis.demandes.filter((d) => d.pseudo !== pseudo);
  if (!etatAmis.bloques.includes(pseudo)) etatAmis.bloques.push(pseudo);
}

// DELETE /api/social/blocked/:id
export async function debloquerJoueur(id: string): Promise<void> {
  etatAmis.bloques = etatAmis.bloques.filter((pseudo) => joueurPublic(pseudo).id !== id);
}

// POST /api/game/games/:gameId/invite  { userId }
export async function inviterDansPartie(_amiId: string, _gameId: string): Promise<void> {}

async function getJoueurParId(id: string): Promise<JoueurPublic> {
  const joueur = trouverJoueur(id);
  if (!joueur) throw new Error('Joueur introuvable.');
  return publier(joueur);
}
