import type { Personnage } from '../connexion/contenu';
import Illustration from './Illustration';
import '../css/PresentationHeros.css';

/** Portrait, histoire et pouvoir du héros choisi, tirés de sa fiche. */
export default function PresentationHeros({ personnage }: { personnage: Personnage }) {
  return (
    <article className="presentation-heros">
      <Illustration className="presentation-heros__portrait" genre="heros" modele={personnage.classe} nom={personnage.nom} asset={personnage.asset} />
      <div>
        <h3>{personnage.nom} <small>{personnage.classe}</small></h3>
        <p>{personnage.description}</p>
        <p className="presentation-heros__histoire">{personnage.histoire}</p>
        <p><strong>{personnage.capacite.nom}.</strong> {personnage.capacite.description}</p>
      </div>
    </article>
  );
}
