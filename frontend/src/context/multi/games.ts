import { apiFetch, lireErreur } from '../../back/client';

export type GameMode = 'cooperatif' | 'chacunPourSoi' | 'equipeVsEquipe';

export type GameVisibility = 'public' | 'prive';

export const modeLabels: Record<GameMode, string> = {
  cooperatif: 'Coopératif',
  chacunPourSoi: 'Chacun pour soi',
  equipeVsEquipe: 'Équipe vs Équipe',
};

export const libelleMode = (mode: GameMode | 'solo') => (mode === 'solo' ? 'Solo' : modeLabels[mode]);

export const modeDescriptions: Record<GameMode, string> = {
  cooperatif: 'Le groupe partage un objectif commun — vous gagnez ensemble.',
  chacunPourSoi: 'Un seul héros triomphe. Les récompenses sont personnelles.',
  equipeVsEquipe: 'Deux factions s\'affrontent pour la même relique.',
};

export const visibilites: Record<GameVisibility, { nom: string; aide: string }> = {
  public: { nom: 'Public', aide: 'Ta partie apparaît dans la liste : tout le monde peut la rejoindre.' },
  prive: { nom: 'Sur invitation', aide: 'Ta partie est cachée : on y entre invité, ou avec son mot de passe si elle en a un.' },
};

export interface Game {
  gameId: string;
  universeId: string;
  titre: string;
  // Id
  hote: string;
  // null pour une partie sur invitation où l'on n'est pas
  hotePseudo: string | null;
  mode: GameMode;
  visibilite: GameVisibility;
  joueursActuels: number;
  joueursMax: number;
  playerIds: string[];
  demarree: boolean;
  // Partie quittée en cours de route : la place est gardée
  peutRevenir: boolean;
}

/** Où aller pour y être : le lobby, ou directement la partie si elle est lancée. */
export const cheminPartie = (partie: { gameId: string; universeId?: string | null; demarree: boolean }) =>
  `/univers/${partie.universeId || 'medieval'}/partie/${partie.gameId}${partie.demarree ? '/jouer' : ''}`;

const API = '/api/game';

type GameApi = {
  gameId: string;
  mode: GameMode;
  maxPlayers: number;
  hostUserId: string;
  hostName?: string | null;
  peutRevenir?: boolean;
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
    hotePseudo: raw.hostName || null,
    mode: raw.mode,
    visibilite: raw.visibilite,
    joueursActuels: raw.playerIds?.length ?? 0,
    joueursMax: raw.maxPlayers,
    playerIds: raw.playerIds ?? [],
    demarree: Boolean(raw.started),
    peutRevenir: Boolean(raw.peutRevenir),
  };
}

export interface NouvellePartie {
  titre: string;
  mode: GameMode;
  visibilite: GameVisibility;
  joueursMax: number;
  password?: string;
}

// Les tables à rejoindre, et d'abord celles du joueur : la sienne, ou celles où il peut revenir.
export async function getGamesByUniverse(universeId: string): Promise<Game[]> {
  const res = await apiFetch(`${API}/games`);
  if (!res.ok) throw new Error(await lireErreur(res));
  const data = await res.json();
  return (data.games as GameApi[])
    .filter((g) => g.mode in modeLabels)
    .map((g) => mapGame(g, universeId))
    .filter((g) => g.universeId === universeId)
    .sort((a, b) => Number(b.demarree) - Number(a.demarree));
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
      password: donnees.password || null,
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

// Libère la place, au lobby comme en jeu, et ferme les autres fenêtres ouvertes sur la partie.
export async function quitterPartie(gameId: string): Promise<void> {
  const res = await apiFetch(`${API}/games/${encodeURIComponent(gameId)}/leave`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  // 404 : il n'y était déjà plus.
  if (!res.ok && res.status !== 404) throw new Error(await lireErreur(res));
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
