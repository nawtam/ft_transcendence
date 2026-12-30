import type { Personnage } from '../context/multi/Personnages';
import { Illustration } from './jeu/Dessins';
import '../css/multi/Personnagecard.css';

interface PersonnageCardProps {
  personnage: Personnage;
  selectionne: boolean;
  pris: boolean;
  verrouille?: boolean;
  onSelectionner: () => void;
}

export default function PersonnageCard({
  personnage,
  selectionne,
  pris,
  verrouille = false,
  onSelectionner,
}: PersonnageCardProps) {
  return (
    <button
      type="button"
      className={`carte-personnage ${selectionne ? 'carte-personnage--selectionne' : ''} ${
        pris ? 'carte-personnage--pris' : ''
      }`}
      onClick={onSelectionner}
      disabled={pris || verrouille}
      aria-pressed={selectionne}
    >
      <Illustration
        className="carte-personnage__portrait"
        genre="heros"
        modele={personnage.classe}
        nom={personnage.nom}
        buste
      />
      <span className="carte-personnage__nom">{personnage.nom}</span>
      <span className="carte-personnage__classe">{personnage.classe}</span>
      {pris && <span className="carte-personnage__pris-label">Pris</span>}
    </button>
  );
}
