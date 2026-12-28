import { effetsDe, type Objet } from '../../connexion/partie';
import Illustration from '../Illustration';
import Modale from '../Modale';

interface FenetreObjetProps {
  objet: Objet;
  peutAgir: boolean;
  onUtiliser: () => void;
  onFermer: () => void;
}

export default function FenetreObjet({ objet, peutAgir, onUtiliser, onFermer }: FenetreObjetProps) {
  const effets = effetsDe(objet);
  return (
    <Modale titre={objet.name} onFermer={onFermer}>
      <div className="fiche-objet">
        <Illustration genre="objet" modele={objet.name} nom={objet.name} asset={objet.asset} />
        <div>
          <p>{objet.description}</p>
          {effets.length > 0 && <p className="fiche-objet__effets">{effets.join(', ')}</p>}
        </div>
      </div>
      {objet.usable && (
        <button type="button" className="modale__valider" onClick={onUtiliser} disabled={!peutAgir}>
          {peutAgir ? 'Utiliser (1 PA)' : 'Attends ton tour pour l’utiliser'}
        </button>
      )}
    </Modale>
  );
}
