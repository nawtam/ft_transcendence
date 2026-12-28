import { carteMedievale } from '../../context/multi/carte';
import type { Scene } from '../../connexion/partie';

interface MiniCarteProps {
  lieuId: string;
  lieuNom: string;
  sorties: Scene['exits'];
  /** Cliquer sur un lieu voisin revient à demander d'y aller. */
  onAller?: (nom: string) => void;
}

export default function MiniCarte({ lieuId, lieuNom, sorties, onAller }: MiniCarteProps) {
  const surLaCarte = carteMedievale.some((c) => c.id === lieuId);
  const horsCarte = sorties.filter((s) => !carteMedievale.some((c) => c.id === s.id));

  return (
    <>
      <ol className="mini-carte">
        {carteMedievale.map((c) => {
          const ici = c.id === lieuId;
          const sortie = sorties.find((s) => s.id === c.id);
          const etat = ici ? ' mini-carte__case--ici' : sortie ? (sortie.open ? ' mini-carte__case--accessible' : ' mini-carte__case--fermee') : '';
          const titre = ici ? 'Vous êtes ici' : sortie ? (sortie.open ? 'Accessible d’ici' : sortie.reason) : undefined;
          return (
            <li key={c.id} className={`mini-carte__case${etat}`} aria-current={ici ? 'location' : undefined} title={titre}>
              {sortie?.open && !ici && onAller ? (
                <button type="button" onClick={() => onAller(sortie.name)}>{c.nom}</button>
              ) : (
                c.nom
              )}
            </li>
          );
        })}
      </ol>
      {lieuId && !surLaCarte && <p className="mini-carte__hors">Hors carte : {lieuNom}</p>}
      {horsCarte.length > 0 && (
        <p className="mini-carte__hors">Aussi : {horsCarte.map((s) => `${s.name}${s.open ? '' : ' (fermé)'}`).join(', ')}</p>
      )}
    </>
  );
}
