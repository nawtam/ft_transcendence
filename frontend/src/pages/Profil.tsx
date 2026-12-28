import { useState } from 'react';
import { Link } from 'react-router-dom';
import { envoyerApi, messageErreur } from '../connexion/api';
import { useJoueur, type PartieJouee } from '../context/JoueurContext';
import { modeLabels, type GameMode } from '../context/multi/games';
import { defisDe, succesDe, type Defi } from '../context/progression';
import Avatar, { nomEmbleme } from '../composants/Avatar';
import EnteteProfil from '../composants/EnteteProfil';
import Header from '../composants/Header';
import ListeSauvegardes, { duree } from '../composants/ListeSauvegardes';
import Modale from '../composants/Modale';
import '../css/profil/refs.css';
import '../css/profil/page.css';
import '../css/profil/banner.css';
import '../css/profil/solo.css';
import '../css/profil/multi.css';
import '../css/profil/succes.css';
import '../css/profil/quetes.css';

type Onglet = 'perso' | 'multi' | 'succes' | 'quetes';
const ONGLETS: [Onglet, string][] = [['perso', 'Solo'], ['multi', 'Multijoueur'], ['succes', 'Succès'], ['quetes', 'Quêtes']];
const CATEGORIES = ['Tous', 'Aventure', 'Multijoueur', 'Maîtrise'];

function GroupeQuetes({ titre, defis }: { titre: string; defis: Defi[] }) {
  return (
    <div className="groupe-quetes">
      <h3 className="titre-groupe-quetes">{titre}</h3>
      <ul className="liste-quetes">
        {defis.map((d) => (
          <li key={d.id} className={`quete-carte ${d.actuel >= d.but ? 'terminee' : ''}`}>
            <div className="quete-entete">
              <div className="quete-texte">
                <p className="quete-nom">{d.nom}</p>
                <p className="quete-desc">{d.description}</p>
              </div>
            </div>
            <div className="quete-progression">
              <div className="quete-progression-barre-fond">
                <div className="quete-progression-barre" style={{ width: `${(d.actuel / d.but) * 100}%` }}></div>
              </div>
              <span className="quete-progression-texte">{d.actuel} / {d.but}</span>
              {d.actuel >= d.but && <span className="quete-terminee-icone"></span>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Bilan({ parties }: { parties: PartieJouee[] }) {
  const victoires = parties.filter((p) => p.resultat === 'victoire').length;
  const secondes = parties.reduce((total, p) => total + p.secondes, 0);
  return (
    <div className="stat-multi">
      <div className="palmares">
        <h2>Palmarès</h2>
        <div className="victoires"><strong>{victoires}</strong><span>Victoires</span></div>
        <div className="Defaites"><strong>{parties.length - victoires}</strong><span>Défaites</span></div>
        <div className="heures-de-jeu"><strong>{duree(secondes)}</strong><span>De jeu</span></div>
      </div>
      <section className="Historique">
        <h2 className="title-historique">Historique</h2>
        {parties.length === 0 && <p className="profil-vide">Aucune partie terminée pour l’instant.</p>}
        <ul className="multi-historique">
          {parties.map((p) => (
            <li key={`${p.gameId}-${p.date}`} className="multi-partie">
              <span className="multi-univers">{p.personnage ?? 'Aventurier'}</span>
              <span className="p-perso">
                {new Date(p.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })} · {duree(p.secondes)}
                {p.compagnons.length > 0 && ` · avec ${p.compagnons.join(', ')}`}
              </span>
              <span className="p-mode">{modeLabels[p.mode as GameMode] ?? p.mode} · +{p.xp} XP</span>
              <span className={`multi-resultat ${p.resultat === 'victoire' ? 'Victoire' : 'Défaite'}`}>
                {p.resultat === 'victoire' ? 'Victoire' : 'Défaite'}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Profil() {
  const { profil, rafraichir } = useJoueur();
  const [ongletActif, setOngletActif] = useState<Onglet>('perso');
  const [categorieActive, setCategorieActive] = useState('Tous');
  const [seulementADebloquer, setSeulementADebloquer] = useState(false);
  const [choixAvatar, setChoixAvatar] = useState(false);
  const [erreur, setErreur] = useState('');

  const changerAvatar = async (avatar: string) => {
    setErreur('');
    try {
      await envoyerApi('/me/avatar', { avatar });
      await rafraichir();
      setChoixAvatar(false);
    } catch (err) {
      setErreur(messageErreur(err));
    }
  };

  const contenu = () => {
    if (!profil) {
      return (
        <p className="profil-vide">
          Le profil n’a pas pu être lu. <button type="button" className="companions-lien" onClick={rafraichir}>Réessayer</button>
        </p>
      );
    }
    if (ongletActif === 'perso') {
      return (
        <>
          <Bilan parties={profil.historique.filter((p) => p.mode === 'solo')} />
          <section className="Historique profil-sauvegardes">
            <h2 className="title-historique">Sauvegardes</h2>
            <ListeSauvegardes solo />
          </section>
        </>
      );
    }
    if (ongletActif === 'multi') return <Bilan parties={profil.historique.filter((p) => p.mode !== 'solo')} />;
    if (ongletActif === 'quetes') {
      const defis = defisDe(profil);
      return (
        <div className="contenu-quetes">
          <div className="quetes-header">
            <h2>Quêtes &amp; défis</h2>
            <span className="quetes-reset">Les défis repartent à zéro chaque jour et chaque lundi</span>
          </div>
          <GroupeQuetes titre="Défis journaliers" defis={defis.journaliers} />
          <GroupeQuetes titre="Défis hebdomadaires" defis={defis.hebdomadaires} />
        </div>
      );
    }
    const succes = succesDe(profil);
    const nbDebloques = succes.filter((s) => s.actuel >= s.but).length;
    const visibles = succes.filter(
      (s) => (categorieActive === 'Tous' || s.categorie === categorieActive) && (!seulementADebloquer || s.actuel < s.but),
    );
    return (
      <div className="contenu-succes">
        <div className="succes-header">
          <h2>Succès</h2>
          <span className="succes-compteur">{nbDebloques} / {succes.length} débloqués</span>
        </div>
        <div className="succes-barre-fond">
          <div className="succes-barre" style={{ width: `${(nbDebloques / succes.length) * 100}%` }}></div>
        </div>
        <div className="succes-filtres">
          {CATEGORIES.map((cat) => (
            <button key={cat} type="button" className={`succes-filtre ${categorieActive === cat ? 'actif' : ''}`} onClick={() => setCategorieActive(cat)}>
              {cat}
            </button>
          ))}
          <button type="button" className={`succes-toggle ${seulementADebloquer ? 'actif' : ''}`} aria-pressed={seulementADebloquer} onClick={() => setSeulementADebloquer(!seulementADebloquer)}>
            À débloquer
          </button>
        </div>
        <ul className="succes-grille">
          {visibles.map((s) => {
            const debloque = s.actuel >= s.but;
            return (
              <li key={s.id} className={`succes-carte ${debloque ? 'debloque' : 'verrouille'}`}>
                <span className="succes-etat"></span>
                <div className="succes-infos">
                  <p className="succes-titre">{s.titre} <span className={`succes-rarete ${s.rarete}`}>{s.rarete}</span></p>
                  <p className="succes-desc">{s.description}</p>
                  {!debloque && (
                    <div className="succes-progression">
                      <div className="succes-progression-barre-fond">
                        <div className="succes-progression-barre" style={{ width: `${(s.actuel / s.but) * 100}%` }}></div>
                      </div>
                      <span className="succes-progression-texte">{s.actuel} / {s.but}</span>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  return (
    <div>
      <Header />
      <div className="p-page">
        <Link to="/" className="btn-retour">← Retour</Link>
        <main className="box-main">
          <EnteteProfil surAvatar={() => setChoixAvatar(true)} />
          <div className="barre-onglets" role="tablist">
            {ONGLETS.map(([cle, nom]) => (
              <button
                key={cle}
                type="button"
                role="tab"
                aria-selected={ongletActif === cle}
                className={`section-${cle}${ongletActif === cle ? ' onglet-actif' : ''}`}
                onClick={() => setOngletActif(cle)}
              >
                {nom}
              </button>
            ))}
          </div>
          <div className="zone-contenu">{contenu()}</div>
        </main>
      </div>

      {choixAvatar && profil && (
        <Modale titre="Choisir un emblème" onFermer={() => setChoixAvatar(false)}>
          {erreur && <p className="modale__erreur" role="alert">{erreur}</p>}
          <div className="choix-embleme">
            {profil.avatars.map((cle) => (
              <button key={cle} type="button" aria-pressed={profil.avatar === cle} aria-label={nomEmbleme(cle)} title={nomEmbleme(cle)} onClick={() => changerAvatar(cle)}>
                <Avatar pseudo={cle} embleme={cle} taille={60} />
              </button>
            ))}
          </div>
        </Modale>
      )}
    </div>
  );
}

export default Profil;
