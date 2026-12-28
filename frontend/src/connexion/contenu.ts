import { envoyerApi, lireApi } from './api';
import { adressePartie } from './sauvegardes';

export type Stat = 'force' | 'agilite' | 'intelligence' | 'charisme';
export type Stats = Record<Stat, number>;

export const STATS: { cle: Stat; nom: string; effet: string }[] = [
  { cle: 'force', nom: 'Force', effet: 'Attaque du chevalier' },
  { cle: 'agilite', nom: 'Agilité', effet: 'Défense, attaque de la voleuse' },
  { cle: 'intelligence', nom: 'Intelligence', effet: 'Attaque du mage' },
  { cle: 'charisme', nom: 'Charisme', effet: 'Attaque de la prêtresse, confidences' },
];

export interface Personnage {
  id: string;
  nom: string;
  classe: string;
  description: string;
  histoire: string;
  stats: Partial<Stats>;
  capacite: { nom: string; description: string; delai?: number };
  asset: string;
}

export interface LieuContenu {
  id: string;
  nom: string;
  description: string;
  asset: string;
}

export interface Contenu {
  univers: { id: string; nom: string; description: string };
  objectif: { nom: string; description: string; difficulte: string; xp: number } | null;
  personnages: Personnage[];
  repartition: { points: number; max: number };
  lieux: LieuContenu[];
}

let contenu: Promise<Contenu> | null = null;

/** Fiches de la base de contenu. Elles ne changent pas en cours de route : une seule lecture suffit. */
export function getContenu(): Promise<Contenu> {
  contenu ??= lireApi<Contenu>('/content').catch((err) => {
    contenu = null;
    throw err;
  });
  return contenu;
}

export const AUCUN_POINT: Stats = { force: 0, agilite: 0, intelligence: 0, charisme: 0 };

export async function commencerSolo(personnageId: string, points: Stats): Promise<string> {
  return adressePartie(await envoyerApi('/solo', { personnageId, points }));
}
