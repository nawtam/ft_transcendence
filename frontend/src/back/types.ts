import type { UniverseId } from '../context/multi/universe';
import type { GameMode } from '../context/multi/games';

export type Presence = 'en-ligne' | 'en-partie' | 'hors-ligne';


export interface JoueurPublic {
  id: string;
  pseudo: string;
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
  id: string;
  deMoi: boolean;
  texte: string;
  envoyeLe: string;
}

export interface Conversation {
  joueur: JoueurPublic;
  messages: MessagePrive[];
  nonLus: number;
}

export type Notification = {
  id: string;
  creeLe: string;
  lue: boolean;
} & (
  | { type: 'demande_ami'; joueur: JoueurPublic; demandeId: string }
  | { type: 'ami_accepte'; joueur: JoueurPublic }
  | { type: 'invitation'; joueur: JoueurPublic; gameId: string; universeId: UniverseId; titrePartie: string }
  | { type: 'succes'; succesNom: string; titreDebloque: string | null }
);

// Mêmes compteurs que la table player_stat
export interface Statistiques {
  parties: number;
  victoires: number;
  defaites: number;
  dureeSec: number;
}

export interface ProfilJoueur extends JoueurPublic {
  inscritLe: string | null;
  nombreAmis: number;
  statistiques: Statistiques;
}

export interface LigneClassement {
  rang: number;
  joueur: JoueurPublic;
  statistiques: Statistiques;
}

// Mêmes valeurs que match_players.result
export type Resultat = 'victory' | 'defeat' | 'draw';

export interface Participant {
  joueur: JoueurPublic;
  personnage: string;
  classe: string;
  resultat: Resultat;
}

export interface PartieTerminee {
  id: string;
  universeId: UniverseId;
  mode: GameMode;
  titre: string;
  objectif: string;
  joueLe: string;
  dureeSec: number;
  resultat: Resultat;
  participants: Participant[];
}

export interface EtapeObjectif {
  texte: string;
  facultative: boolean;
  reussie: boolean;
}

export interface DetailPartieTerminee extends PartieTerminee {
  recit: string;
  etapes: EtapeObjectif[];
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
