import type { GameMode } from './games';
import type { UniverseId } from './universe';

export interface Objectif {
  nom: string;
  description: string;
  difficulte: string;
}


const objectifsMockes: Partial<Record<UniverseId, Partial<Record<GameMode, Objectif>>>> = {
  medieval: {
    cooperatif: {
      nom: 'La Chute de Balerion',
      description:
        "Explorer le Royaume de Lancélion, rassembler des armes capables de percer les écailles d'ébène de Balerion et rapporter sa langue au Roi Aegon.",
      difficulte: 'Moyenne',
    },
  },
};

export async function getObjectif(universeId: UniverseId, mode: GameMode): Promise<Objectif | null> {
  return objectifsMockes[universeId]?.[mode] ?? null;
}
