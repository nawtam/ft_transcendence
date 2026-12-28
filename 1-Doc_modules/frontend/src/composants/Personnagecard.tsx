import type { Personnage } from '../context/multi/Personnages';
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
      {/* L'initiale reste visible tant que le portrait n'existe pas dans assets/. */}
      <span className="carte-personnage__portrait">
        {personnage.nom.split(' ').at(-1)?.charAt(0)}
        <span
          className="carte-personnage__image"
          style={{ backgroundImage: `url(${personnage.asset})` }}
        />
      </span>
      <span className="carte-personnage__nom">{personnage.nom}</span>
      <span className="carte-personnage__classe">{personnage.classe}</span>
      {pris && <span className="carte-personnage__pris-label">Pris</span>}
    </button>
  );
}
