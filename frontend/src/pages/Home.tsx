import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Key } from 'lucide-react';
import multiImage from '../assets/home/multi.jpg';
import CompanionsSidebar from '../composants/CompanionsSidebar';
import ModaleRejoindrePartie from '../composants/ModaleRejoindrePartie';
import { UniverseCard } from '../composants/UniversCard';
import { useJoueur } from '../context/JoueurContext';
import type { Joueur } from '../context/JoueurContext';
import { universeList } from '../context/multi/universe';
import { useTitrePage } from '../utils/useTitrePage';
import '../css/Home.css';

function Home() {
  const { joueur, pret } = useJoueur();
  useTitrePage();

  if (!pret) return null;
  return joueur ? <AccueilJoueur joueur={joueur} /> : <AccueilVisiteur />;
}

function AccueilJoueur({ joueur }: { joueur: Joueur }) {
  const navigate = useNavigate();
  const [modaleOuverte, setModaleOuverte] = useState(false);

  return (
    <div className="accueil">
      <CompanionsSidebar />
      <main className="accueil__principal">
        <div className="entete-page">
          <div>
            <p className="entete-page__label">Bienvenue, {joueur.pseudo}</p>
            <h1 className="entete-page__titre accueil__titre">Choisis ton destin</h1>
          </div>
          <button type="button" className="bouton bouton--violet" onClick={() => setModaleOuverte(true)}>
            <Key size={15} />
            Rejoindre avec un code
          </button>
        </div>
        <GrilleUnivers />
      </main>

      {modaleOuverte && (
        <ModaleRejoindrePartie
          onFermer={() => setModaleOuverte(false)}
          onRejointe={(partie) => navigate(`/univers/${partie.universeId}/partie/${partie.gameId}`)}
        />
      )}
    </div>
  );
}

function AccueilVisiteur() {
  return (
    <main className="accueil-visiteur">
      <section className="hero">
        <div className="hero__texte">
          <h1 className="hero__titre">Choisis ton destin</h1>
          <p className="hero__description">
            Réunis tes compagnons autour d'une table en ligne. Une intelligence artificielle tient le
            rôle du maître du jeu : tu décris ce que fait ton personnage, elle raconte la suite.
          </p>
          <div className="hero__actions">
            <Link to="/registration" className="bouton bouton--plein">
              Créer un compte
            </Link>
            <Link to="/connexion" className="bouton">
              J'ai déjà un compte
            </Link>
          </div>
        </div>
        <img className="hero__image" src={multiImage} alt="Une bande de chats prête à partir à l'aventure" />
      </section>
      <GrilleUnivers />
    </main>
  );
}

function GrilleUnivers() {
  const ouverts = universeList.filter((universe) => universe.disponible);
  const aVenir = universeList.filter((universe) => !universe.disponible);

  return (
    <>
      <section className="univers-ouverts" aria-label="Univers ouverts">
        {ouverts.map((universe) => (
          <UniverseCard key={universe.id} universe={universe} />
        ))}
      </section>
      {aVenir.length > 0 && (
        <section aria-labelledby="univers-a-venir">
          <h2 id="univers-a-venir" className="panneau__titre univers-a-venir__titre">
            Bientôt
          </h2>
          <div className="univers-a-venir">
            {aVenir.map((universe) => (
              <UniverseCard key={universe.id} universe={universe} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

export default Home;
