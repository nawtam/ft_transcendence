import type { Notification } from './types';
import { joueurPublic, nomTitre, notifications, succes, titres } from './donneesFictives';



// GET /api/social/notifications — la plus récente en premier
export async function getNotifications(): Promise<Notification[]> {
  return notifications.map((n): Notification => {
    const base = { id: n.id, creeLe: n.creeLe, lue: n.lue };
    switch (n.type) {
      case 'invitation':
        return { ...base, type: n.type, joueur: joueurPublic(n.pseudo), gameId: n.gameId, universeId: n.universeId, titrePartie: n.titrePartie };
      case 'demande_ami':
        return { ...base, type: n.type, joueur: joueurPublic(n.pseudo), demandeId: n.demandeId };
      case 'ami_accepte':
        return { ...base, type: n.type, joueur: joueurPublic(n.pseudo) };
      case 'succes': {
        const titre = titres.find((t) => t.succesId === n.succesId);
        return {
          ...base,
          type: n.type,
          succesNom: succes.find((s) => s.id === n.succesId)?.nom ?? '',
          titreDebloque: titre ? nomTitre(titre.id) : null,
        };
      }
    }
  });
}

// POST /api/social/notifications/:id/read
export async function marquerNotificationLue(id: string): Promise<void> {
  const notification = notifications.find((n) => n.id === id);
  if (notification) notification.lue = true;
}

// POST /api/social/notifications/read-all
export async function marquerToutesLues(): Promise<void> {
  for (const notification of notifications) notification.lue = true;
}
