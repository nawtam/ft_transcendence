import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getContenu, type LieuContenu } from '../connexion/contenu';
import { listerSauvegardes, type Sauvegarde } from '../connexion/sauvegardes';
import { useJoueur } from '../context/JoueurContext';
import EnteteProfil from '../composants/EnteteProfil';
import Header from '../composants/Header';
import { duree } from '../composants/ListeSauvegardes';
import '../css/profil/refs.css';
import '../css/profil/page.css';
import '../css/profil/banner.css';
import '../css/profil/solo.css';
import '../css/aventure.css';

/** Camp de base du joueur solo : où il en est, le royaume à parcourir, et la porte d'entrée du jeu. */
function Aventure() {
  const { profil } = useJoueur();
  const [lieux, setLieux] = useState<LieuContenu[]>([]);
  const [derniere, setDerniere] = useState<Sauvegarde | null>(null);

  useEffect(() => {
    let annule = false;
    getContenu().then((c) => !annule && setLieux(c.lieux)).catch(() => {});
    listerSauvegardes()
      .then((liste) => !annule && setDerniere(liste.find((s) => s.resume.mode === 'solo' && !s.resume.fin) ?? null))
      .catch(() => {});
    return () => {
      annule = true;
    };
  }, []);

  const solo = profil?.historique.filter((p) => p.mode === 'solo') ?? [];
  const victoires = solo.filter((p) => p.resultat === 'victoire').length;

  return (
    <div>
      <Header />
      <div className="p-page">
        <Link to="/" className="btn-retour">← Retour</Link>

        <main className="box-main">
          <EnteteProfil details={derniere ? `Lieu actuel : ${derniere.resume.lieu}` : undefined} />

          <div className="contenu-perso">
            <div className="stat-perso">
              <div className="stat-force">{solo.length}<span>Aventures</span></div>
              <div className="stat-agilite">{victoires}<span>Victoires</span></div>
              <div className="stat-endurance">{solo.length - victoires}<span>Défaites</span></div>
              <div className="stat-intelligent">{duree(solo.reduce((t, p) => t + p.secondes, 0))}<span>De jeu</span></div>
            </div>

            <div className="lieux">
              <span className="title-lieux">Le royaume de Lancélion</span>
              <ul className="liste-lieux">
                {lieux.map((lieu) => (
                  <li key={lieu.id} className={`lieu-carte ${lieu.id === derniere?.resume.lieuId ? 'decouvert' : ''}`}>
                    <span className="lieu-etat"></span>
                    <div className="lieu-infos">
                      <p className="lieu-nom">{lieu.nom}</p>
                      <p className="lieu-desc">{lieu.description}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="quetes-aventure">
              <span className="title-quetes-aventure">Dernière aventure</span>
              {derniere ? (
                <ul className="liste-quetes-aventure">
                  <li className="quete-aventure-carte decouverte">
                    <span className="quete-aventure-etat"></span>
                    <div className="quete-aventure-infos">
                      <p className="quete-aventure-titre">{derniere.resume.personnage}</p>
                      <p className="quete-aventure-desc">
                        Tour {derniere.resume.tour}, {derniere.resume.pv}/{derniere.resume.pvMax} PV. {derniere.resume.objectif}
                      </p>
                    </div>
                  </li>
                </ul>
              ) : (
                <p className="plus-tard">Aucune aventure en cours</p>
              )}
            </div>
          </div>
          <Link to="/play-Aventure" className="btn-play">Jouer</Link>
        </main>
      </div>
    </div>
  );
}

export default Aventure;
