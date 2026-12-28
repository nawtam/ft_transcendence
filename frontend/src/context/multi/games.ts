import { apiFetch, lireErreur } from '../../back/client';

export type GameMode = 'cooperatif' | 'chacunPourSoi' | 'equipeVsEquipe';

export type GameVisibility = 'public' | 'prive';

export const modeLabels: Record<GameMode, string> = {
  cooperatif: 'Coopératif',
  chacunPourSoi: 'Chacun pour soi',
  equipeVsEquipe: 'Équipe vs Équipe',
};

export const modeDescriptions: Record<GameMode, string> = {
  cooperatif: 'Le groupe partage un objectif commun — vous gagnez ensemble.',
  chacunPourSoi: 'Un seul héros triomphe. Les récompenses sont personnelles.',
  equipeVsEquipe: 'Deux factions s\'affrontent pour la même relique.',
};

export interface Game {
  gameId: string;
  universeId: string;
  titre: string;
  // Id
  hote: string;
  // null tant que l'API ne renvoie pas `hostUsername`
  hotePseudo: string | null;
  mode: GameMode;
  visibilite: GameVisibility;
  joueursActuels: number;
  joueursMax: number;
  playerIds: string[];
}

const API = '/api/game';

type GameApi = {
  gameId: string;
  mode: GameMode;
  maxPlayers: number;
  hostUserId: string;
  hostUsername?: string | null;
  // true une fois la partie lancée
  started?: boolean;
  visibilite: GameVisibility;
  playerIds: string[];
  titre?: string;
  universeId?: string | null;
  hasPassword?: boolean;
  createdAt?: string;
};

function mapGame(raw: GameApi, universeIdFallback?: string): Game {
  return {
    gameId: raw.gameId,
    universeId: raw.universeId || universeIdFallback || 'medieval',
    titre: raw.titre || `Partie ${raw.gameId}`,
    hote: raw.hostUserId,
    hotePseudo: raw.hostUsername || null,
    mode: raw.mode,
    visibilite: raw.visibilite,
    joueursActuels: raw.playerIds?.length ?? 0,
    joueursMax: raw.maxPlayers,
    playerIds: raw.playerIds ?? [],
  };
}

export interface NouvellePartie {
  titre: string;
  mode: GameMode;
  visibilite: GameVisibility;
  joueursMax: number;
  password?: string;
}

export async function getGamesByUniverse(universeId: string): Promise<Game[]> {
  const res = await apiFetch(`${API}/games`);
  if (!res.ok) throw new Error(await lireErreur(res));
  const data = await res.json();
  return (data.games as GameApi[])
    .filter((g) => g.mode in modeLabels && !g.started)
    .map((g) => mapGame(g, universeId))
    .filter((g) => g.universeId === universeId);
}

export async function getGameById(
  gameId: string,
  universeId?: string,
): Promise<Game | undefined> {
  const res = await apiFetch(`${API}/games/${encodeURIComponent(gameId)}`);
  if (res.status === 404) return undefined;
  if (!res.ok) throw new Error(await lireErreur(res));
  return mapGame(await res.json(), universeId);
}

export async function creerPartie(
  universeId: string,
  donnees: NouvellePartie,
): Promise<Game> {
  const res = await apiFetch(`${API}/games`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: donnees.mode,
      maxPlayers: donnees.joueursMax,
      visibilite: donnees.visibilite,
      password: donnees.visibilite === 'prive' ? donnees.password : null,
      titre: donnees.titre,
      universeId,
    }),
  });
  if (!res.ok) throw new Error(await lireErreur(res));
  return mapGame(await res.json(), universeId);
}

export async function rejoindrePartie(
  gameId: string,
  options: { password?: string; universeId?: string } = {},
): Promise<Game> {
  const res = await apiFetch(`${API}/games/${encodeURIComponent(gameId)}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      password: options.password ?? null,
    }),
  });
  if (!res.ok) throw new Error(await lireErreur(res));
  return mapGame(await res.json(), options.universeId);
}

export async function rejoindreParCode(
  code: string,
  password?: string,
): Promise<Game | undefined> {
  const gameId = code.trim();
  if (!gameId) return undefined;
  const existing = await getGameById(gameId);
  if (!existing) return undefined;
  return rejoindrePartie(gameId, {
    password,
    universeId: existing.universeId,
  });
}
