import { getContenu, type Personnage } from '../../connexion/contenu';
import type { UniverseId } from './universe';

export type { Personnage };

/**
 * Personnages jouables, lus dans la base de contenu par le service game.
 * Seul l'univers médiéval a ses fiches : les autres univers se jouent pour
 * l'instant avec ces mêmes héros, comme le fait déjà le serveur.
 */
export async function getPersonnagesByUniverse(_universeId: UniverseId): Promise<Personnage[]> {
  return (await getContenu()).personnages;
}
