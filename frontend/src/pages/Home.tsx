import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Key } from 'lucide-react';
import CompanionsSidebar from '../composants/CompanionsSidebar';
import ModaleRejoindrePartie from '../composants/ModaleRejoindrePartie';
import { UniverseCard } from '../composants/UniversCard';
import { Figurine, SceneTheatre } from '../composants/jeu/Dessins';
import { useJoueur } from '../context/JoueurContext';
import type { Joueur } from '../context/JoueurContext';
import { cheminPartie } from '../context/multi/games';
import { universeList } from '../context/multi/universe';
import { useTitrePage } from '../utils/useTitrePage';
import '../css/multi/game.css';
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
          onRejointe={(partie) => navigate(cheminPartie(partie))}
        />
      )}
    </div>
  );
}

const HEROS = [
  { nom: 'Sire Arthur', classe: 'Chevalier' },
  { nom: 'Dame Yseult', classe: 'Voleuse' },
  { nom: 'Morvan', classe: 'Mage' },
  { nom: 'Brianne', classe: 'Prêtresse' },
];

// Visiteur : une seule chose à faire ici, se connecter ou créer un compte.
function AccueilVisiteur() {
  const heros = (liste: typeof HEROS) =>
    liste.map((h) => <Figurine key={h.nom} genre="heros" modele={h.classe} nom={h.nom} />);

  return (
    <main className="accueil-visiteur">
      <h1 className="accueil-visiteur__titre">Choisis ton destin</h1>
      <p className="accueil-visiteur__texte">
        Joue avec tes amis à une jeu de rôle en ligne.
      </p>
      <div className="accueil-visiteur__actions">
        <Link to="/registration" className="bouton bouton--plein">
          Créer un compte
        </Link>
        <Link to="/connexion" className="bouton">
          Se connecter
        </Link>
      </div>
      <div className="accueil-visiteur__scene">
        <SceneTheatre lieuId="antre-dragon" lieuNom="L’antre du dragon">
          <div className="theatre__groupe">{heros(HEROS.slice(0, 2))}</div>
          <div className="theatre__groupe">{heros(HEROS.slice(2))}</div>
          <div className="theatre__groupe">
            <Figurine genre="monstre" modele="dragon" nom="Balerion" />
          </div>
        </SceneTheatre>
      </div>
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