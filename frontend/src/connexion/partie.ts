import type { Stat } from './contenu';

/** Messages du service game pour la page de jeu (services/game/src/game/views.js). */
export interface Objet {
  id: string;
  name: string;
  type: string;
  description: string;
  asset: string;
  usable: boolean;
  effets: Record<string, number>;
}

export interface Scene {
  id: string;
  name: string;
  description: string;
  asset: string;
  exits: { id: string; name: string; open: boolean; reason: string }[];
  enemies: { id: string; name: string; hp: number; maxHp: number; asset: string }[];
  items: { id: string; name: string; asset: string }[];
  npcs: { id: string; name: string; asset: string; hostile: boolean }[];
  objects: { id: string; name: string; asset: string; used: boolean }[];
}

export interface FicheHeros {
  personnageId: string | null;
  nom: string;
  classe: string;
  description: string;
  histoire: string;
  asset: string;
  capacite: { nom: string; description: string; attente: number } | null;
  stats: Record<Stat, number>;
  attaque: number;
  arme: string;
  defense: number;
  effets: string[];
  mort: { cause: string; lieu: string } | null;
  xp: number;
}

export interface Journal {
  objectif: {
    nom: string;
    description: string;
    xp: number;
    etapes: { texte: string; indices: string; facultatif: boolean; faite: boolean }[];
  } | null;
  quetes: {
    id: string;
    nom: string;
    statut: 'active' | 'terminee' | 'echouee' | string;
    xp: number;
    etapes: { texte: string; faite: boolean }[];
  }[];
}

export interface EtatJoueur {
  hp: number;
  maxHp: number;
  location: string;
  items: Objet[];
  scene: Scene | null;
  fiche: FicheHeros;
  journal: Journal;
}

export interface EtatTour {
  currentTurnUserId: string | null;
  busy: boolean;
  maxPa: number;
  tour: number;
  paByUser: Record<string, number>;
}

export interface Equipier {
  id: string;
  username: string;
  personnageId: string | null;
  personnage: string;
  classe: string;
  mort: boolean;
  xp: number;
  hp: number;
  maxHp: number;
  location: string;
  lieu: string;
}

export interface FinPartie {
  resultat: 'victoire' | 'defaite';
  texte: string;
  cause?: string;
  par?: string;
  gagnants: string[];
  mode: string;
  tours: number;
  secondes: number;
  joueurs: { id: string; username: string; personnageId: string | null; personnage: string; xp: number; mort: { cause: string; lieu: string } | null }[];
  quetes: string[];
}

export const POUVOIRS: Record<string, string> = {
  soin: 'points de vie rendus',
  defense: 'défense',
  attaque: 'attaque',
  poison: 'dégâts de venin par coup',
  perce_ecailles: 'perce les écailles',
};

export const effetsDe = (objet: Objet) =>
  Object.entries(objet.effets).map(([cle, valeur]) => (cle === 'perce_ecailles' ? POUVOIRS[cle] : `+${valeur} ${POUVOIRS[cle] ?? cle}`));
