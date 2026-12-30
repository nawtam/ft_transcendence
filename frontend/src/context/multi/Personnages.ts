import { appelerJeu } from '../../back/client';
import type { UniverseId } from './universe';

export type Attribut = 'force' | 'agilite' | 'intelligence' | 'charisme';

export interface Personnage {
  id: string;
  nom: string;
  classe: string;
  description: string;
  capacite: { nom: string; description: string };
  statsDeBase: Record<Attribut, number>;
  // Points à répartir en plus des stats de base, et plafond d'un attribut
  points: number;
  statMax: number;
  asset: string;
}

interface Contenu {
  univers: { id: string };
  personnages: (Omit<Personnage, 'statsDeBase' | 'points'> & { stats: Record<Attribut, number> })[];
  repartition: { points: number };
}

/** Les fiches viennent de database/content, servies par le jeu. Les autres univers n'en ont pas encore. */
export async function getPersonnagesByUniverse(universeId: UniverseId): Promise<Personnage[]> {
  const { univers, personnages, repartition } = await appelerJeu<Contenu>('/content');
  if (univers.id !== universeId) return [];
  return personnages.map(({ stats, ...fiche }) => ({ ...fiche, statsDeBase: stats, points: repartition.points }));
}
