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
