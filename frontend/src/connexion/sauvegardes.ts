import { envoyerApi, lireApi, typographier } from './api';

export interface ResumeSauvegarde {
  titre: string;
  mode: string;
  tour: number;
  secondes: number;
  lieuId: string;
  lieu: string;
  personnageId: string;
  personnage: string;
  pv: number;
  pvMax: number;
  objectif: string | null;
  fin: string | null;
  joueurs: { id: string; username: string; personnage: string }[];
}

export interface Sauvegarde {
  id: string;
  gameId: string;
  type: 'auto' | 'manuelle';
  nom: string;
  resume: ResumeSauvegarde;
  creeLe: string;
  majLe: string;
}

interface PartieChargee {
  gameId: string;
  universeId: string | null;
}

export const listerSauvegardes = async () =>
  (await lireApi<{ sauvegardes: Sauvegarde[] }>('/saves')).sauvegardes;

/** Remet la partie dans l'état de la sauvegarde et rend l'adresse où la jouer. */
export async function chargerSauvegarde(id: string): Promise<string> {
  return adressePartie(await envoyerApi<PartieChargee>(`/saves/${id}/load`));
}

export const renommerSauvegarde = (id: string, nom: string) =>
  envoyerApi<Sauvegarde>(`/saves/${id}/rename`, { nom: typographier(nom) });

export const supprimerSauvegarde = (id: string) => envoyerApi(`/saves/${id}/delete`);

export const adressePartie = ({ gameId, universeId }: PartieChargee) =>
  `/univers/${universeId || 'medieval'}/partie/${gameId}/jouer`;
