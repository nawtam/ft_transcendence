import type { UniverseId } from './universe';

export type Attribut = 'force' | 'agilite' | 'intelligence' | 'charisme';

export interface Personnage {
  id: string;
  nom: string;
  classe: string;
  description: string;
  capacite: { nom: string; description: string };
  statsDeBase: Record<Attribut, number>;
  // Points à répartir en plus des stats de base, et plafond d'un attribut
  points: number;
  statMax: number;
  asset: string;
}

// Mock en attendant le back. Rien à l'extérieur de ce fichier n'accède à ce
// tableau directement — seul getPersonnagesByUniverse() est exporté, donc le
// jour où le back existe, seul le corps de cette fonction change.
//
// Contenu recopié de database/content/universe/medieval/characters/*.json :
// l'id est le nom du fichier, pour que le serveur s'y retrouve.
const personnagesMockes: Record<UniverseId, Personnage[]> = {
  medieval: [
    {
      id: 'sire-arthur',
      nom: 'Sire Arthur',
      classe: 'Guerrier',
      description: 'Un chevalier loyal de Lancélion formé au maniement des armes lourdes, déterminé à protéger le royaume face aux flammes de Balerion.',
      capacite: { nom: 'Rempart de Lancélion', description: "Encaisse les coups à la place d'un allié et renforce l'efficacité des boucliers." },
      statsDeBase: { force: 6, agilite: 3, intelligence: 2, charisme: 4 },
      points: 5,
      statMax: 10,
      asset: '/assets/universe/medieval/characters/sire-arthur.png',
    },
    {
      id: 'dame-yseult',
      nom: 'Dame Yseult',
      classe: 'Voleuse',
      description: "Une éclaireuse agile qui connaît chaque recoin oublié du royaume, idéale pour infiltrer l'Ancien Bastion et frapper les points faibles des créatures.",
      capacite: { nom: 'Pas Silencieux', description: "Permet de fouiller les ruines discrètement et d'infliger des coups précis avec Excalibur ou une lame empoisonnée." },
      statsDeBase: { force: 3, agilite: 7, intelligence: 4, charisme: 4 },
      points: 5,
      statMax: 10,
      asset: '/assets/universe/medieval/characters/dame-yseult.png',
    },
    {
      id: 'morvan',
      nom: 'Morvan',
      classe: 'Mage',
      description: 'Un érudit itinérant versé dans les légendes anciennes des dragons et les décoctions alchimiques.',
      capacite: { nom: 'Savoir Ancien', description: 'Déchiffre les énigmes anciennes et amplifie les effets des préparations alchimiques contre les écailles de dragon.' },
      statsDeBase: { force: 2, agilite: 3, intelligence: 7, charisme: 4 },
      points: 5,
      statMax: 10,
      asset: '/assets/universe/medieval/characters/morvan.png',
    },
    {
      id: 'brianne',
      nom: 'Brianne',
      classe: 'Prêtresse',
      description: "Une prêtresse bienveillante liée aux esprits des eaux de Lancélion, capable de soutenir ses alliés et d'apaiser la colère des anciens.",
      capacite: { nom: 'Bénédiction des Eaux', description: "Restaure la vitalité d'un allié et favorise le dialogue avec les esprits et habitants du royaume." },
      statsDeBase: { force: 2, agilite: 3, intelligence: 5, charisme: 6 },
      points: 5,
      statMax: 10,
      asset: '/assets/universe/medieval/characters/brianne.png',
    },
  ],
  // TODO : à compléter quand les personnages et assets de ces univers seront prêts.
  fantastique: [],
  cyberpunk: [],
  pirate: [],
  western: [],
  apocalyptique: [],
  spatial: [],
  greceAntique: [],
};

// Signature déjà async : quand l'API existera, remplacer le corps par
// fetch(`/api/univers/${universeId}/personnages`) — les appelants (lobby.tsx)
// traitent déjà ça comme une Promise, rien d'autre à changer.
export async function getPersonnagesByUniverse(universeId: UniverseId): Promise<Personnage[]> {
  return personnagesMockes[universeId] ?? [];
}
