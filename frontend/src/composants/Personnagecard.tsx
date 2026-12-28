import type { Personnage } from '../connexion/contenu';
import Illustration from './Illustration';
import '../css/multi/Personnagecard.css';

interface PersonnageCardProps {
  personnage: Personnage;
  selectionne: boolean;
  pris?: boolean;
  onSelectionner: () => void;
}

export default function PersonnageCard({ personnage, selectionne, pris = false, onSelectionner }: PersonnageCardProps) {
  return (
    <button
      type="button"
      className={`carte-personnage ${selectionne ? 'carte-personnage--selectionne' : ''} ${
        pris ? 'carte-personnage--pris' : ''
      }`}
      onClick={onSelectionner}
      disabled={pris}
      aria-pressed={selectionne}
    >
      <span className="carte-personnage__portrait">
        <Illustration buste genre="heros" modele={personnage.classe} nom={personnage.nom} asset={personnage.asset} />
      </span>
      <span className="carte-personnage__nom">{personnage.nom}</span>
      <span className="carte-personnage__classe">{personnage.classe}</span>
      {pris && <span className="carte-personnage__pris-label">Pris</span>}
    </button>
  );
}
