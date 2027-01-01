import type { UniverseId } from '../context/multi/universe';
import type { GameMode } from '../context/multi/games';

export type Presence = 'en-ligne' | 'en-partie' | 'hors-ligne';


export interface JoueurPublic {
  id: string;
  pseudo: string;
  // Image URL, or null for the default avatar
  avatar: string | null;
  titre: string;
  presence: Presence;
}

// Lobby ou partie où le joueur est inscrit en ce moment.
export interface PartieEnCours {
  gameId: string;
  titre: string;
  universeId: UniverseId | null;
  enCours: boolean;
}

export interface Demande {
  id: string;
  joueur: JoueurPublic;
  sens: 'recue' | 'envoyee';
  creeLe: string;
}

export interface MessagePrive {
  id: number;
  auteurId: string;
  auteur: string;
  texte: string;
  envoyeLe: string;
}

export interface Conversation {
  id: string;
  type: 'prive' | 'groupe';
  // Nom du groupe, ou pseudo de l'autre joueur
  nom: string;
  // The other player's avatar; always null for a group
  avatar: string | null;
  membres: { id: string; pseudo: string; avatar: string | null }[];
  nonLus: number;
  // Début du dernier message
  dernier: { auteurId: string; texte: string } | null;
  date: string;
}

// Messages chargés d'une conversation, du plus ancien au plus récent.
export interface Fil {
  messages: MessagePrive[];
  // false : seulement ce qui est arrivé en direct, l'historique reste à demander
  charge: boolean;
  // Il n'y a plus rien avant le premier
  complet: boolean;
}

type Auteur = Pick<JoueurPublic, 'id' | 'pseudo'>;

export type Notification = {
  id: string;
  creeLe: string;
  lue: boolean;
} & (
  | { type: 'demande_ami'; joueur: Auteur; demandeId: string }
  | { type: 'ami_accepte'; joueur: Auteur }
  | { type: 'groupe'; joueur: Auteur; groupeId: string; nom: string }
  | { type: 'invitation'; joueur: Auteur; gameId: string; titrePartie: string }
  | { type: 'succes'; succesNom: string; titreDebloque: string | null }
);

// Ce qui vient d'arriver, montré quelques secondes par-dessus la page.
export type Annonce =
  | { cle: string; genre: 'notification'; notification: Notification }
  | { cle: string; genre: 'message'; conversation: Conversation; message: MessagePrive };

// Mêmes compteurs que la table player_stat
export interface Statistiques {
  parties: number;
  victoires: number;
  defaites: number;
}

export interface ProfilJoueur extends JoueurPublic {
  nombreAmis: number;
  statistiques: Statistiques & { dureeSec: number };
  // null : réservé à ses amis
  historique: PartieTerminee[] | null;
}

export interface LigneClassement {
  rang: number;
  joueur: JoueurPublic;
  statistiques: Statistiques;
}

// Mêmes valeurs que match_players.result
export type Resultat = 'victory' | 'defeat' | 'draw';

interface PartieJouee {
  id: number;
  mode: GameMode | 'solo';
  joueLe: string;
  dureeSec: number;
}

// Vue par l'un de ses joueurs
export interface PartieTerminee extends PartieJouee {
  personnage: string;
  resultat: Resultat;
}

export interface DetailPartieTerminee extends PartieJouee {
  participants: {
    id: string;
    pseudo: string;
    avatar: string | null;
    personnage: string;
    classe: string;
    resultat: Resultat;
    xp: number;
  }[];
}

export type Rarete = 'Commun' | 'Rare' | 'Épique' | 'Légendaire';
export type CategorieSucces = 'Aventure' | 'Exploration' | 'Combat' | 'Compagnie';

export interface Succes {
  id: string;
  nom: string;
  description: string;
  rarete: Rarete;
  categorie: CategorieSucces;
  titreDebloque: string | null;
  debloque: boolean;
  progression?: { actuel: number; but: number };
}

export interface Titre {
  id: string;
  nom: string;
  debloque: boolean;
  condition: string;
}

export interface Preferences {
  notifDemandes: boolean;
  notifInvitations: boolean;
  notifSucces: boolean;
  afficherPresence: boolean;
  invitationsAmisSeulement: boolean;
}
