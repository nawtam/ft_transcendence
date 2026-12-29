import { apiFetch, lireErreur, traduireErreur } from '../back/client';
import { refreshSession } from '../context/authSession';

// Tout ce que la page de jeu échange avec le service game : lecture, sauvegardes,
// connexion en direct, et la forme des messages reçus.

/* ===================== Requêtes ===================== */
async function lire<T>(chemin: string, options?: RequestInit): Promise<T> {
  const res = await apiFetch(`/api/game${chemin}`, options);
  if (!res.ok) throw new Error(await lireErreur(res));
  return res.json();
}

const TRADUCTIONS: Record<string, string> = {
  'Not your turn.': 'Ce n’est pas ton tour.',
  'Game has not started.': 'La partie n’a pas commencé.',
  'A turn is already being resolved.': 'Une action est déjà en cours.',
};
export const traduireJeu = (texte: string) => TRADUCTIONS[texte] ?? traduireErreur(texte);

export const messageErreur = (err: unknown) =>
  err instanceof Error && err.message ? err.message : 'Une erreur est survenue.';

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

/** Fiches des héros de l'univers. */
export const getPersonnages = async () => (await lire<{ personnages: Personnage[] }>('/content')).personnages;

export interface Sauvegarde {
  id: string;
  gameId: string;
  type: 'auto' | 'manuelle';
  nom: string;
  resume: { tour: number; lieu: string; pv: number; pvMax: number };
  majLe: string;
}

/** Sauvegardes d'une partie. Elles appartiennent à l'hôte : vide pour les autres. */
export const listerSauvegardes = async (gameId: string) =>
  (await lire<{ sauvegardes: Sauvegarde[] }>('/saves')).sauvegardes.filter((s) => s.gameId === gameId);

/** Toute la table repart de cette sauvegarde : le serveur renvoie l'état à chacun. */
export const chargerSauvegarde = (id: string) =>
  lire(`/saves/${encodeURIComponent(id)}/load`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });

export const duree = (secondes: number) => {
  const minutes = Math.round(secondes / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
};

/* ===================== Connexion en direct ===================== */
export type StatutPartie = 'connexion' | 'connecte' | 'reconnexion' | 'session-expiree' | 'refuse';

export interface LienPartie {
  /** Renvoie false si le message n'est pas parti. */
  envoyer: (message: object) => boolean;
  fermer: () => void;
}

interface Reactions {
  surOuverture?: (envoyer: LienPartie['envoyer']) => void;
  surMessage: (donnees: any) => void;
  surStatut?: (statut: StatutPartie) => void;
}

// Codes de fermeture envoyés par le service game.
const SESSION_EXPIREE = 4401;
const ACCES_REFUSE = 1008;
const ATTENTES_MS = [1000, 2000, 4000, 8000, 15000];

/** Connexion à une partie, partagée par le lobby et la page de jeu. */
export const ouvrirPartie = (gameId: string, reactions: Reactions) =>
  ouvrirCanal(`gameId=${encodeURIComponent(gameId)}`, reactions);

/** Coupure réseau : on revient tout seul. Session expirée : on la renouvelle, puis on revient. */
function ouvrirCanal(parametres: string, { surOuverture, surMessage, surStatut }: Reactions): LienPartie {
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  const url = `${proto}://${window.location.host}/api/game?${parametres}`;
  let ws: WebSocket;
  let essais = 0;
  let sessionRenouvelee = false;
  let ferme = false;
  let pageQuittee = false;
  let minuterie: number | undefined;

  const envoyer = (message: object) => {
    if (ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify(message));
    return true;
  };

  const connecter = () => {
    if (ferme || pageQuittee) return;
    const lien = new WebSocket(url);
    ws = lien;

    ws.onopen = () => {
      if (ferme) return;
      surStatut?.('connecte');
      surOuverture?.(envoyer);
    };

    ws.onmessage = (event) => {
      if (ferme) return;
      let donnees;
      try {
        donnees = JSON.parse(String(event.data));
      } catch {
        return; // message illisible : ignoré
      }
      if (donnees.type !== 'error') {
        essais = 0;
        sessionRenouvelee = false;
      }
      surMessage(donnees);
    };

    ws.onclose = async (event) => {
      if (ferme || pageQuittee || ws !== lien) return;
      if (event.code === ACCES_REFUSE) {
        surStatut?.('refuse');
        return;
      }
      surStatut?.('reconnexion');
      if (event.code === SESSION_EXPIREE) {
        if (sessionRenouvelee || !(await refreshSession())) {
          if (!ferme) surStatut?.('session-expiree');
          return;
        }
        sessionRenouvelee = true;
        connecter();
        return;
      }
      minuterie = window.setTimeout(connecter, ATTENTES_MS[Math.min(essais, ATTENTES_MS.length - 1)]);
      essais += 1;
    };
  };

  // En quittant le site, Chrome peut garder la page en mémoire avec sa connexion ouverte :
  // le joueur resterait « en partie » pour ses amis. On coupe au départ, on revient au retour.
  const partir = () => {
    pageQuittee = true;
    window.clearTimeout(minuterie);
    ws.close();
  };
  const revenir = (event: PageTransitionEvent) => {
    if (!event.persisted) return;
    pageQuittee = false;
    essais = 0;
    connecter();
  };
  window.addEventListener('pagehide', partir);
  window.addEventListener('pageshow', revenir);

  surStatut?.('connexion');
  connecter();

  return {
    envoyer,
    fermer: () => {
      ferme = true;
      window.removeEventListener('pagehide', partir);
      window.removeEventListener('pageshow', revenir);
      window.clearTimeout(minuterie);
      ws.close();
    },
  };
}

export const libelleStatut: Record<StatutPartie, string> = {
  connexion: 'Connexion…',
  connecte: '',
  reconnexion: 'Connexion perdue, reconnexion…',
  'session-expiree': 'Session expirée : reconnecte-toi.',
  refuse: 'Connexion refusée par le serveur.',
};

/* ===================== Messages reçus ===================== */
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
  joueurs: {
    id: string;
    username: string;
    personnageId: string | null;
    personnage: string;
    xp: number;
    mort: { cause: string; lieu: string } | null;
  }[];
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
  Object.entries(objet.effets).map(([cle, valeur]) =>
    cle === 'perce_ecailles' ? POUVOIRS[cle] : `+${valeur} ${POUVOIRS[cle] ?? cle}`,
  );

/* ===================== Carte ===================== */
// Carte 3×3 du royaume : mêmes lieux et mêmes cases que
// database/content/universe/medieval/maps/maps.json.
export interface CaseCarte {
  id: string;
  nom: string;
}

export const carteMedievale: CaseCarte[] = [
  { id: 'antre-dragon', nom: 'Antre' },
  { id: 'foret-sombre', nom: 'Forêt' },
  { id: 'pont-pierre', nom: 'Pont' },
  { id: 'lac', nom: 'Lac' },
  { id: 'forge', nom: 'Forge' },
  { id: 'taverne', nom: 'Taverne' },
  { id: 'ruines', nom: 'Ruines' },
  { id: 'place-village', nom: 'Village' },
  { id: 'chateau', nom: 'Château' },
];