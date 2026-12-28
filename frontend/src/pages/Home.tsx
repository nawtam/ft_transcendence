import DestinyCard from '../composants/DestinyCard';
import soloImage from '../assets/home/solo.jpg';
import multiImage from '../assets/home/multi.jpg';
import Header from '../composants/Header';
import CompanionsSidebar from '../composants/CompanionsSidebar';
import { useJoueur } from '../context/JoueurContext';
import '../css/Home.css';

function Home() {
  const { moi, pret } = useJoueur();
  if (!pret) return null;

  return (
    <div>
      <Header />
      <div className="page">
        <div className="page-body">
          {moi ? <CompanionsSidebar /> : <div className="sidebar-placeholder" />}
          <main className="hero">
            <p className="eyebrow">Bienvenue, aventurier</p>
            <h1 className="title">Choisis ton destin</h1>
            <div className="cards">
              <DestinyCard
                title="Aventure Solo"
                description="Plonge dans une saga narrative dont tu es le héro."
                image={soloImage}
                href="/Aventure"
              />
              <DestinyCard
                title="Multijoueur"
                description="Rejoins un univers avec des compagnons"
                image={multiImage}
                href="/hub"
              />
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

export default Home;
