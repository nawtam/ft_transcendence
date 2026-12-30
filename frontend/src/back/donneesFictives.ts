import type { CategorieSucces, Preferences, Rarete } from './types';

// Ce que le serveur ne garde pas encore : les succès, les titres et les préférences.
// Le reste (joueurs, amis, messages, parties, classement) vient du service game.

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

/* ---------- Le joueur connecté ---------- */

// Remis à zéro à chaque rechargement de la page.
export const etatMoi = {
  titreId: 'aventurier' as string,
  preferences: {
    notifDemandes: true,
    notifInvitations: true,
    notifSucces: true,
    afficherPresence: true,
    invitationsAmisSeulement: false,
  } as Preferences,
};

export function nomTitre(titreId: string): string {
  return titres.find((t) => t.id === titreId)?.nom ?? 'Aventurier';
}
