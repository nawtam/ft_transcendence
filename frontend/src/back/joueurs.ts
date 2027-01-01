import { ErreurApi, appelerJeu } from './client';
import { succes, titres } from './donneesFictives';
import type {
  DetailPartieTerminee,
  LigneClassement,
  PartieTerminee,
  Presence,
  ProfilJoueur,
  Resultat,
  Succes,
} from './types';

/** Fiche d'un joueur telle que le service game l'envoie. */
export interface CarteJoueur {
  id: string;
  pseudo: string;
  avatar: string | null;
  niveau: number;
  statut?: Presence | null;
}

export const versJoueur = ({ id, pseudo, avatar, niveau, statut }: CarteJoueur) => ({
  id,
  pseudo,
  avatar,
  titre: `Niveau ${niveau}`,
  presence: statut ?? ('hors-ligne' as const),
});

const versResultat = (resultat: string): Resultat => (resultat === 'victoire' ? 'victory' : 'defeat');

/** null si aucun joueur ne porte ce pseudo. */
async function ouRien<T>(requete: Promise<T>): Promise<T | null> {
  try {
    return await requete;
  } catch (err) {
    if (err instanceof ErreurApi && err.statut === 404) return null;
    throw err;
  }
}

interface ProfilRecu extends CarteJoueur {
  nombreAmis: number;
  stats: { parties: number; victoires: number; defaites: number; secondes: number };
  historique:
    | { id: number; mode: PartieTerminee['mode']; personnage: string; resultat: string; date: string; secondes: number }[]
    | null;
}

export async function getProfil(pseudo: string): Promise<ProfilJoueur | null> {
  const recu = await ouRien(appelerJeu<ProfilRecu>(`/profiles/${encodeURIComponent(pseudo)}`));
  if (!recu) return null;
  const { parties, victoires, defaites, secondes } = recu.stats;
  return {
    ...versJoueur(recu),
    nombreAmis: recu.nombreAmis,
    statistiques: { parties, victoires, defaites, dureeSec: secondes },
    // La plus récente en premier
    historique:
      recu.historique?.map((partie) => ({
        id: partie.id,
        mode: partie.mode,
        personnage: partie.personnage,
        resultat: versResultat(partie.resultat),
        joueLe: partie.date,
        dureeSec: partie.secondes,
      })) ?? null,
  };
}

interface PartieRecue {
  id: number;
  mode: PartieTerminee['mode'];
  date: string;
  secondes: number;
  joueurs: { id: string; pseudo: string; avatar: string | null; personnage: string; classe: string; resultat: string; xp: number }[];
}

export async function getPartieTerminee(id: string): Promise<DetailPartieTerminee | null> {
  const recue = await ouRien(appelerJeu<PartieRecue>(`/matches/${encodeURIComponent(id)}`));
  return (
    recue && {
      id: recue.id,
      mode: recue.mode,
      joueLe: recue.date,
      dureeSec: recue.secondes,
      participants: recue.joueurs.map((joueur) => ({ ...joueur, resultat: versResultat(joueur.resultat) })),
    }
  );
}

// Trié par le serveur : victoires, puis taux de victoire
export async function getClassement(): Promise<LigneClassement[]> {
  type Ligne = CarteJoueur & { rang: number; parties: number; victoires: number; defaites: number };
  const { joueurs } = await appelerJeu<{ joueurs: Ligne[] }>('/leaderboard');
  return joueurs.map(({ rang, parties, victoires, defaites, ...joueur }) => ({
    rang,
    joueur: versJoueur(joueur),
    statistiques: { parties, victoires, defaites },
  }));
}

/**
 * Les succès que le palmarès suffit à vérifier. Les autres restent verrouillés :
 * le serveur ne suit pas encore ce qu'ils demandent.
 */
export function getSucces({ statistiques: { parties, victoires }, nombreAmis }: ProfilJoueur): Succes[] {
  const atteints: Record<string, number> = {
    'premier-souffle': parties,
    'chasseur-de-dragon': victoires,
    veteran: victoires,
    'cercle-de-confiance': nombreAmis,
  };
  return succes.map(({ but, ...definition }) => {
    const actuel = atteints[definition.id];
    const debloque = actuel !== undefined && actuel >= (but ?? 1);
    return {
      ...definition,
      debloque,
      titreDebloque: titres.find((t) => t.succesId === definition.id)?.nom ?? null,
      progression: !debloque && but && actuel !== undefined ? { actuel, but } : undefined,
    };
  });
}
