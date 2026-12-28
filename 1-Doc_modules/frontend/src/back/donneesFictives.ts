
import { ensureMoi } from '../context/authSession';
import type { Moi } from '../context/authSession';
import type {
  CategorieSucces,
  EtapeObjectif,
  JoueurPublic,
  Preferences,
  Presence,
  Rarete,
  Resultat,
  Statistiques,
} from './types';

export function ilYA(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

const HEURE = 60;
const JOUR = 24 * HEURE;

export const MOI = '@moi';

/* ---------- Titres et succès ---------- */

export const titres = [
  { id: 'aventurier', nom: 'Aventurier', succesId: null },
  { id: 'compagnon', nom: 'Compagnon fidèle', succesId: 'compagnon-darmes' },
  { id: 'voix-du-lac', nom: 'Voix du lac', succesId: 'voix-du-lac' },
  { id: 'tueur-de-dragon', nom: 'Tueur de dragon', succesId: 'chasseur-de-dragon' },
  { id: 'increvable', nom: "L'Increvable", succesId: 'increvable' },
  { id: 'veteran', nom: 'Vétéran de Lancélion', succesId: 'veteran' },
] as const;

export interface DefinitionSucces {
  id: string;
  nom: string;
  description: string;
  rarete: Rarete;
  categorie: CategorieSucces;
  but?: number;
}

export const succes: DefinitionSucces[] = [
  { id: 'premier-souffle', nom: 'Premier souffle', description: 'Terminer ta première partie.', rarete: 'Commun', categorie: 'Aventure' },
  { id: 'chasseur-de-dragon', nom: 'Chasseur de dragon', description: 'Terrasser Balerion et rapporter sa langue au Roi Aegon.', rarete: 'Épique', categorie: 'Aventure' },
  { id: 'flammes-bleues', nom: 'Flammes bleues', description: 'Convaincre Malakor le Vran de distiller une Fleur de Lune Sombre.', rarete: 'Rare', categorie: 'Aventure' },
  { id: 'veteran', nom: 'Vétéran', description: 'Gagner 10 parties.', rarete: 'Légendaire', categorie: 'Aventure', but: 10 },
  { id: 'marcheur-dombres', nom: "Marcheur d'ombres", description: 'Traverser la Forêt Sombre.', rarete: 'Commun', categorie: 'Exploration' },
  { id: 'fouilleur', nom: 'Fouilleur de ruines', description: "Trouver de l'acier valyrien dans les Ruines de l'Ancien Bastion.", rarete: 'Commun', categorie: 'Exploration' },
  { id: 'voix-du-lac', nom: 'Voix du lac', description: "Résoudre l'énigme de la Dame du Lac.", rarete: 'Rare', categorie: 'Exploration' },
  { id: 'cartographe', nom: 'Cartographe', description: 'Découvrir les 9 lieux de Lancélion.', rarete: 'Épique', categorie: 'Exploration', but: 9 },
  { id: 'meute-dispersee', nom: 'Meute dispersée', description: 'Vaincre un Loup des Ombres.', rarete: 'Commun', categorie: 'Combat' },
  { id: 'increvable', nom: 'Increvable', description: "Gagner une partie sans qu'aucun joueur ne tombe.", rarete: 'Légendaire', categorie: 'Combat' },
  { id: 'compagnon-darmes', nom: "Compagnon d'armes", description: 'Terminer une partie avec un ami.', rarete: 'Commun', categorie: 'Compagnie' },
  { id: 'table-pleine', nom: 'Table pleine', description: 'Terminer une partie à 4 joueurs.', rarete: 'Rare', categorie: 'Compagnie' },
  { id: 'cercle-de-confiance', nom: 'Cercle de confiance', description: 'Avoir 10 amis.', rarete: 'Rare', categorie: 'Compagnie', but: 10 },
];

/* ---------- Joueurs ---------- */

interface JoueurFictif {
  id: string;
  pseudo: string;
  titreId: string;
  presence: Presence;
  inscritLe: string;
  nombreAmis: number;
  statistiques: Statistiques;
  succes: string[];
}

function j(
  pseudo: string,
  titreId: string,
  presence: Presence,
  joursInscrit: number,
  nombreAmis: number,
  [victoires, defaites, heures]: [number, number, number],
  succesObtenus: string[],
): JoueurFictif {
  return {
    id: pseudo.toLowerCase(),
    pseudo,
    titreId,
    presence,
    inscritLe: ilYA(joursInscrit * JOUR),
    nombreAmis,
    statistiques: { parties: victoires + defaites, victoires, defaites, dureeSec: heures * 3600 },
    succes: succesObtenus,
  };
}

const DEBUT = ['premier-souffle', 'marcheur-dombres', 'meute-dispersee'];
const AVANCE = [...DEBUT, 'fouilleur', 'compagnon-darmes', 'table-pleine', 'voix-du-lac', 'chasseur-de-dragon'];

export const joueurs: JoueurFictif[] = [
  j('Milio', 'voix-du-lac', 'en-ligne', 48, 9, [7, 4, 16], [...DEBUT, 'voix-du-lac', 'compagnon-darmes', 'table-pleine']),
  j('Veigar', 'tueur-de-dragon', 'en-partie', 61, 14, [9, 6, 23], AVANCE),
  j('Mordekaiser', 'veteran', 'en-ligne', 75, 21, [18, 9, 41], [...AVANCE, 'veteran', 'flammes-bleues', 'cercle-de-confiance']),
  j('Seraphine', 'compagnon', 'hors-ligne', 33, 6, [2, 3, 7], [...DEBUT, 'compagnon-darmes']),
  j('Draven', 'increvable', 'hors-ligne', 70, 12, [13, 11, 35], [...AVANCE, 'increvable', 'veteran', 'cercle-de-confiance']),
  j('Ombrelune', 'aventurier', 'en-ligne', 12, 3, [1, 1, 3], DEBUT),
  j('Sorrel', 'compagnon', 'en-ligne', 20, 5, [4, 2, 9], [...DEBUT, 'compagnon-darmes']),
  j('Grimoald', 'veteran', 'hors-ligne', 80, 17, [15, 8, 36], [...AVANCE, 'veteran', 'cercle-de-confiance']),
  j('Thalia_B', 'tueur-de-dragon', 'en-ligne', 40, 8, [6, 5, 17], AVANCE),
  j('Kaelen', 'aventurier', 'hors-ligne', 5, 1, [0, 2, 3], ['premier-souffle', 'marcheur-dombres']),
];

export function nomTitre(titreId: string): string {
  return titres.find((t) => t.id === titreId)?.nom ?? 'Aventurier';
}

export function trouverJoueur(pseudo: string): JoueurFictif | undefined {
  return joueurs.find((x) => x.pseudo.toLowerCase() === pseudo.toLowerCase());
}

export function publier(joueur: JoueurFictif): JoueurPublic {
  const { id, pseudo, titreId, presence } = joueur;
  return { id, pseudo, titre: nomTitre(titreId), presence };
}

export function joueurPublic(pseudo: string): JoueurPublic {
  const joueur = trouverJoueur(pseudo);
  if (!joueur) throw new Error(`Joueur fictif inconnu : ${pseudo}`);
  return publier(joueur);
}

/* ---------- Le joueur connecté ---------- */

export const etatMoi = {
  titreId: 'voix-du-lac' as string,
  succes: ['premier-souffle', 'marcheur-dombres', 'meute-dispersee', 'compagnon-darmes', 'table-pleine', 'voix-du-lac', 'chasseur-de-dragon'],
  progression: { cartographe: 6 } as Record<string, number>,
  preferences: {
    notifDemandes: true,
    notifInvitations: true,
    notifSucces: true,
    afficherPresence: true,
    invitationsAmisSeulement: false,
  } as Preferences,
};

export async function moiOuErreur(): Promise<Moi> {
  const moi = await ensureMoi();
  if (!moi) throw new Error('Ta session a expiré. Reconnecte-toi.');
  return moi;
}

export function moiPublic(moi: Moi): JoueurPublic {
  return { id: moi.id, pseudo: moi.username, titre: nomTitre(etatMoi.titreId), presence: 'en-ligne' };
}

/* ---------- Amis ---------- */

export const etatAmis = {
  amis: ['Milio', 'Veigar', 'Mordekaiser', 'Ombrelune', 'Seraphine', 'Draven'],
  demandes: [
    { id: 'd1', pseudo: 'Sorrel', sens: 'recue' as 'recue' | 'envoyee', creeLe: ilYA(35) },
    { id: 'd2', pseudo: 'Thalia_B', sens: 'envoyee' as 'recue' | 'envoyee', creeLe: ilYA(2 * JOUR) },
  ],
  bloques: ['Kaelen'],
};

/* ---------- Messages privés ---------- */

interface MessageFictif {
  id: string;
  deMoi: boolean;
  texte: string;
  envoyeLe: string;
}

export const conversations: Record<string, { messages: MessageFictif[]; nonLus: number }> = {
  Veigar: {
    nonLus: 2,
    messages: [
      { id: 'm1', deMoi: false, texte: "GG pour hier, on l'a eu de justesse.", envoyeLe: ilYA(JOUR + 90) },
      { id: 'm2', deMoi: true, texte: "Merci à Milio surtout, sans son soin je tombais dans l'antre.", envoyeLe: ilYA(JOUR + 84) },
      { id: 'm3', deMoi: false, texte: 'On refait une table ce soir ? Je prends Morvan.', envoyeLe: ilYA(24) },
      { id: 'm4', deMoi: false, texte: 'Mordekaiser est partant aussi.', envoyeLe: ilYA(22) },
    ],
  },
  Milio: {
    nonLus: 0,
    messages: [
      { id: 'm5', deMoi: false, texte: "T'as trouvé la réponse à l'énigme du lac ?", envoyeLe: ilYA(5 * HEURE) },
      { id: 'm6', deMoi: true, texte: 'Oui, mais je te laisse chercher !', envoyeLe: ilYA(5 * HEURE - 3) },
      { id: 'm7', deMoi: false, texte: "C'est cruel. Je vais demander à l'aubergiste.", envoyeLe: ilYA(5 * HEURE - 5) },
    ],
  },
  Seraphine: {
    nonLus: 1,
    messages: [
      { id: 'm8', deMoi: true, texte: 'Dispo ce week-end pour une partie ?', envoyeLe: ilYA(3 * JOUR) },
      { id: 'm9', deMoi: false, texte: 'Samedi soir oui, dimanche je peux pas.', envoyeLe: ilYA(2 * JOUR) },
    ],
  },
};

/* ---------- Notifications ---------- */

export const notifications = [
  { id: 'n1', type: 'invitation' as const, pseudo: 'Milio', gameId: 'game-demo', universeId: 'medieval' as const, titrePartie: 'La veillée du dragon', creeLe: ilYA(8), lue: false },
  { id: 'n2', type: 'demande_ami' as const, pseudo: 'Sorrel', demandeId: 'd1', creeLe: ilYA(35), lue: false },
  { id: 'n3', type: 'succes' as const, succesId: 'voix-du-lac', creeLe: ilYA(JOUR + 40), lue: true },
  { id: 'n4', type: 'ami_accepte' as const, pseudo: 'Ombrelune', creeLe: ilYA(3 * JOUR), lue: true },
];

/* ---------- Parties terminées ---------- */

const ETAPES = [
  'Se préparer au village, à la forge ou auprès de la Dame du Lac',
  'Terrasser Balerion dans son antre volcanique et récupérer sa langue',
  'Apporter la langue de Balerion au Roi Aegon, au château',
];

function etapes(...reussies: boolean[]): EtapeObjectif[] {
  return ETAPES.map((texte, i) => ({ texte, facultative: i === 0, reussie: reussies[i] }));
}

interface PartieFictive {
  id: string;
  titre: string;
  joueLe: string;
  dureeSec: number;
  resultat: Resultat;
  equipe: [pseudo: string, personnage: string, classe: string][];
  recit: string;
  etapes: EtapeObjectif[];
}

const ARTHUR = ['Sire Arthur', 'Guerrier'] as const;
const YSEULT = ['Dame Yseult', 'Voleuse'] as const;
const MORVAN = ['Morvan', 'Mage'] as const;
const BRIANNE = ['Brianne', 'Prêtresse'] as const;

export const parties: PartieFictive[] = [
  {
    id: '105', titre: 'Dernier feu avant l’antre', joueLe: ilYA(JOUR + 2 * HEURE), dureeSec: 98 * 60, resultat: 'victory',
    equipe: [[MOI, ...YSEULT], ['Veigar', ...MORVAN], ['Milio', ...BRIANNE], ['Mordekaiser', ...ARTHUR]],
    recit: "La troupe a forcé l'antre par le passage de la cascade. Sire Arthur a tenu la gueule du dragon assez longtemps pour que Dame Yseult trouve la faille sous l'aile. Au château, le Roi Aegon n'a rien dit : il a posé la main sur la langue de Balerion et s'est assis.",
    etapes: etapes(true, true, true),
  },
  {
    id: '104', titre: 'Les brumes du lac', joueLe: ilYA(4 * JOUR), dureeSec: 74 * 60, resultat: 'victory',
    equipe: [[MOI, ...BRIANNE], ['Milio', ...MORVAN], ['Seraphine', ...YSEULT]],
    recit: "Brianne a répondu à la Dame du Lac avant même la fin de l'énigme. Excalibur en main, les trois compagnons ont traversé la Forêt Sombre sans s'arrêter, et le combat contre Balerion n'a duré que quelques tours.",
    etapes: etapes(true, true, true),
  },
  {
    id: '103', titre: 'Trop tôt, trop près', joueLe: ilYA(9 * JOUR), dureeSec: 41 * 60, resultat: 'defeat',
    equipe: [[MOI, ...ARTHUR], ['Draven', ...YSEULT]],
    recit: "Partis droit vers l'antre sans passer par la forge, les deux aventuriers ont découvert trop tard que l'acier ordinaire glisse sur les écailles d'ébène. Les cendres sont retombées sur Lancélion.",
    etapes: etapes(false, false, false),
  },
  {
    id: '102', titre: 'Soirée au Sanglier Doré', joueLe: ilYA(15 * JOUR), dureeSec: 112 * 60, resultat: 'victory',
    equipe: [[MOI, ...MORVAN], ['Mordekaiser', ...ARTHUR], ['Veigar', ...YSEULT]],
    recit: "Une rumeur entendue à la taverne a mené la troupe jusqu'aux ruines, puis à l'acier valyrien. Morvan a préparé l'antre pendant que les deux autres attiraient le dragon dehors.",
    etapes: etapes(true, true, true),
  },
  {
    id: '101', titre: 'Première table', joueLe: ilYA(22 * JOUR), dureeSec: 56 * 60, resultat: 'defeat',
    equipe: [[MOI, ...YSEULT], ['Seraphine', ...BRIANNE]],
    recit: "Les Loups des Ombres ont eu raison de la troupe à la lisière. Balerion, lui, n'a jamais su qu'on le cherchait.",
    etapes: etapes(true, false, false),
  },
];
