import { Link } from 'react-router-dom';
import Header from '../composants/Header';
import ListeSauvegardes from '../composants/ListeSauvegardes';
import '../css/NouvelleAventure.css';

export default function Sauvegardes() {
  return (
    <div>
      <Header />
      <div className="p-page depart">
        <Link to="/" className="btn-retour">← Retour</Link>
        <h1 className="depart__titre">Sauvegardes</h1>
        <p className="depart__resume">
          Chaque partie garde une sauvegarde automatique, refaite à chaque tour. En équipe, elle appartient à l’hôte : quand il la reprend, ses compagnons reçoivent une invitation à revenir.
        </p>
        <section className="depart__panneau" style={{ borderRadius: 8 }}>
          <ListeSauvegardes />
        </section>
      </div>
    </div>
  );
}
