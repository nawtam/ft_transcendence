import { Link } from 'react-router-dom';
import { useTitrePage } from '../utils/useTitrePage';
import '../css/Introuvable.css';

export default function Introuvable() {
  useTitrePage('Page introuvable');
  return (
    <main className="introuvable">
      <p className="introuvable__code">404</p>
      <h1 className="introuvable__titre">Ce chemin ne mène nulle part</h1>
      <p className="introuvable__texte">La page a disparu, ou l'adresse contient une erreur.</p>
      <Link to="/" className="bouton bouton--plein">
        Retour à l'accueil
      </Link>
    </main>
  );
}
