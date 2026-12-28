import { Link } from 'react-router-dom';
import Header from '../composants/Header';

/** Une adresse inconnue menait à une page vide : on dit où l'on est et comment revenir. */
export default function Introuvable() {
  return (
    <>
      <Header />
      <main className="p-page" style={{ textAlign: 'center', paddingTop: '6rem' }}>
        <h1 style={{ fontFamily: 'var(--font-display)', color: 'var(--color-gold)' }}>Ce chemin ne mène nulle part</h1>
        <p style={{ margin: '1rem 0 2rem' }}>La page demandée n’existe pas.</p>
        <Link to="/" className="btn-retour">← Retour à l’accueil</Link>
      </main>
    </>
  );
}
