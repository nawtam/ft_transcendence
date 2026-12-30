import { apiFetch, lireErreur } from '../back/client';
import type { GameMode } from '../context/multi/games';
import type { UniverseId } from '../context/multi/universe';

/** Un héros tel qu'il était à la sauvegarde. */
export interface HerosSauve {
  // Compte qui le jouait à ce moment-là
  id: string;
  username: string;
  personnageId: string | null;
  personnage: string;
  classe: string;
  lieu: string;
  pv: number;
  pvMax: number;
  xp: number;
  objets: string[];
  mort: boolean;
}

export interface Sauvegarde {
  id: string;
  gameId: string;
  type: 'auto' | 'manuelle';
  nom: string;
  majLe: string;
  resume: {
    titre: string;
    mode: GameMode | 'solo';
    tour: number;
    secondes: number;
    lieuId: string;
    lieu: string;
    personnage: string;
    pv: number;
    pvMax: number;
    objectif: string;
    fin: string | null;
    // Les sauvegardes d'avant la reprise à plusieurs ne gardaient que id, username et personnage.
    joueurs: (Pick<HerosSauve, 'id' | 'username' | 'personnage'> & Partial<HerosSauve>)[];
  };
}

async function appeler<T>(chemin: string, corps?: object): Promise<T> {
  const res = await apiFetch(
    `/api/game${chemin}`,
    corps && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) },
  );
  if (!res.ok) throw new Error(await lireErreur(res));
  return res.json();
}

const route = (id: string, action: string) => `/saves/${encodeURIComponent(id)}/${action}`;

export const listerSauvegardes = async () => (await appeler<{ sauvegardes: Sauvegarde[] }>('/saves')).sauvegardes;

/** À plusieurs, ouvre un lobby où chacun retrouve son héros. En solo, la partie repart aussitôt. */
export async function reprendreSauvegarde(id: string) {
  const partie = await appeler<{ gameId: string; universeId: UniverseId | null; started: boolean }>(route(id, 'load'), {});
  return { gameId: partie.gameId, universeId: partie.universeId, demarree: partie.started };
}

export const renommerSauvegarde = (id: string, nom: string) => appeler<Sauvegarde>(route(id, 'rename'), { nom });
export const supprimerSauvegarde = (id: string) => appeler(route(id, 'delete'), {});
