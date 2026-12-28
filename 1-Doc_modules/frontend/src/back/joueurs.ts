import type {
  DetailPartieTerminee,
  LigneClassement,
  PartieTerminee,
  ProfilJoueur,
  Statistiques,
  Succes,
} from './types';
import type { Moi } from '../context/authSession';
import {
  MOI,
  etatAmis,
  etatMoi,
  joueurPublic,
  joueurs,
  moiOuErreur,
  moiPublic,
  nomTitre,
  parties,
  publier,
  succes,
  titres,
  trouverJoueur,
} from './donneesFictives';



const estMoi = (moi: Moi, pseudo: string) => moi.username.toLowerCase() === pseudo.toLowerCase();

function mesStatistiques(): Statistiques {
  const victoires = parties.filter((p) => p.resultat === 'victory').length;
  return {
    parties: parties.length,
    victoires,
    defaites: parties.filter((p) => p.resultat === 'defeat').length,
    dureeSec: parties.reduce((total, p) => total + p.dureeSec, 0),
  };
}

// GET /api/game/players/:pseudo
export async function getProfil(pseudo: string): Promise<ProfilJoueur | null> {
  const moi = await moiOuErreur();
  if (estMoi(moi, pseudo)) {
    return {
      ...moiPublic(moi),
      inscritLe: moi.creeLe,
      nombreAmis: etatAmis.amis.length,
      statistiques: mesStatistiques(),
    };
  }
  const joueur = trouverJoueur(pseudo);
  if (!joueur) return null;
  const { inscritLe, nombreAmis, statistiques } = joueur;
  return { ...publier(joueur), inscritLe, nombreAmis, statistiques };
}

function versPartie(partie: (typeof parties)[number], moi: Moi): PartieTerminee {
  return {
    id: partie.id,
    universeId: 'medieval',
    mode: 'cooperatif',
    titre: partie.titre,
    objectif: 'La Chute de Balerion',
    joueLe: partie.joueLe,
    dureeSec: partie.dureeSec,
    resultat: partie.resultat,
    participants: partie.equipe.map(([pseudo, personnage, classe]) => ({
      joueur: pseudo === MOI ? moiPublic(moi) : joueurPublic(pseudo),
      personnage,
      classe,
      resultat: partie.resultat,
    })),
  };
}

// GET /api/game/players/:pseudo/matches — la plus récente en premier
export async function getHistorique(pseudo: string): Promise<PartieTerminee[]> {
  const moi = await moiOuErreur();
  return parties
    .map((partie) => versPartie(partie, moi))
    .filter((partie) =>
      partie.participants.some((p) => p.joueur.pseudo.toLowerCase() === pseudo.toLowerCase()),
    );
}

// GET /api/game/matches/:id
export async function getPartieTerminee(id: string): Promise<DetailPartieTerminee | null> {
  const moi = await moiOuErreur();
  const partie = parties.find((p) => p.id === id);
  if (!partie) return null;
  return { ...versPartie(partie, moi), recit: partie.recit, etapes: partie.etapes };
}

// GET /api/game/leaderboard — trié par victoires, puis par taux de victoire
export async function getClassement(): Promise<LigneClassement[]> {
  const moi = await moiOuErreur();
  const taux = (s: Statistiques) => (s.parties === 0 ? 0 : s.victoires / s.parties);
  return [
    ...joueurs.map((joueur) => ({ joueur: publier(joueur), statistiques: joueur.statistiques })),
    { joueur: moiPublic(moi), statistiques: mesStatistiques() },
  ]
    .sort(
      (a, b) =>
        b.statistiques.victoires - a.statistiques.victoires ||
        taux(b.statistiques) - taux(a.statistiques),
    )
    .map((ligne, index) => ({ rang: index + 1, ...ligne }));
}

// GET /api/game/players/:pseudo/achievements
export async function getSucces(pseudo: string): Promise<Succes[]> {
  const moi = await moiOuErreur();
  const joueur = estMoi(moi, pseudo) ? null : trouverJoueur(pseudo);
  const obtenus = joueur ? joueur.succes : etatMoi.succes;
  const victoires = joueur ? joueur.statistiques.victoires : mesStatistiques().victoires;
  const amis = joueur ? joueur.nombreAmis : etatAmis.amis.length;

  return succes.map(({ but, ...definition }) => {
    const debloque = obtenus.includes(definition.id);
    const titre = titres.find((t) => t.succesId === definition.id);
    const actuel =
      definition.id === 'veteran' ? victoires
      : definition.id === 'cercle-de-confiance' ? amis
      : joueur ? 4 : (etatMoi.progression[definition.id] ?? 0);
    return {
      ...definition,
      debloque,
      titreDebloque: titre ? nomTitre(titre.id) : null,
      progression: !debloque && but ? { actuel: Math.min(actuel, but), but } : undefined,
    };
  });
}
