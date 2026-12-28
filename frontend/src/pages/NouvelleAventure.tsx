import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { messageErreur } from '../connexion/api';
import { AUCUN_POINT, commencerSolo, getContenu, type Contenu, type Stats } from '../connexion/contenu';
import Header from '../composants/Header';
import ListeSauvegardes from '../composants/ListeSauvegardes';
import PersonnageCard from '../composants/Personnagecard';
import PresentationHeros from '../composants/PresentationHeros';
import RepartitionStats from '../composants/Repartitionstats';
import '../css/NouvelleAventure.css';

/** Départ d'une aventure solo : reprendre une sauvegarde, ou choisir son héros et commencer. */
export default function NouvelleAventure() {
  const navigate = useNavigate();
  const [contenu, setContenu] = useState<Contenu | null>(null);
  const [choisi, setChoisi] = useState<string | null>(null);
  const [points, setPoints] = useState<Stats>(AUCUN_POINT);
  const [onglet, setOnglet] = useState<'nouvelle' | 'charger'>('nouvelle');
  const [nbSauvegardes, setNbSauvegardes] = useState(0);
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [essai, setEssai] = useState(0);

  useEffect(() => {
    let annule = false;
    setErreur('');
    getContenu()
      .then((c) => {
        if (annule) return;
        setContenu(c);
        setChoisi((avant) => avant ?? c.personnages[0]?.id ?? null);
      })
      .catch((err) => !annule && setErreur(messageErreur(err)));
    return () => {
      annule = true;
    };
  }, [essai]);

  const heros = contenu?.personnages.find((p) => p.id === choisi);

  const commencer = async () => {
    if (!choisi) return;
    setErreur('');
    setEnCours(true);
    try {
      navigate(await commencerSolo(choisi, points));
    } catch (err) {
      setErreur(messageErreur(err));
      setEnCours(false);
    }
  };

  return (
    <div>
      <Header />
      <div className="p-page depart">
        <Link to="/Aventure" className="btn-retour">← Retour</Link>
        <h1 className="depart__titre">Aventure solo</h1>
        <p className="depart__resume">
          {contenu?.objectif?.description ?? 'Le royaume de Lancélion attend son héros.'}
        </p>

        <div className="depart__onglets" role="tablist">
          <button type="button" role="tab" aria-selected={onglet === 'nouvelle'} onClick={() => setOnglet('nouvelle')}>
            Nouvelle partie
          </button>
          <button type="button" role="tab" aria-selected={onglet === 'charger'} onClick={() => setOnglet('charger')}>
            Charger une sauvegarde{nbSauvegardes > 0 && ` (${nbSauvegardes})`}
          </button>
        </div>

        {/* Toujours monté : le nombre de sauvegardes s'affiche avant d'ouvrir l'onglet. */}
        <section className="depart__panneau" hidden={onglet !== 'charger'}>
          <ListeSauvegardes solo onChargees={setNbSauvegardes} />
        </section>

        <section className="depart__panneau" hidden={onglet !== 'nouvelle'}>
          {erreur && <p className="sauvegardes__erreur" role="alert">{erreur}</p>}
          {!contenu && !erreur && <p className="sauvegardes__vide">Les héros se préparent…</p>}
          {!contenu && erreur && (
            <button type="button" className="btn-play" onClick={() => setEssai((n) => n + 1)}>Réessayer</button>
          )}
          {contenu && (
            <>
              <h2 className="depart__etape">Choisis ton héros</h2>
              <div className="depart__heros">
                {contenu.personnages.map((p) => (
                  <PersonnageCard key={p.id} personnage={p} selectionne={p.id === choisi} onSelectionner={() => setChoisi(p.id)} />
                ))}
              </div>
              {heros && <PresentationHeros personnage={heros} />}
              <RepartitionStats
                bases={heros?.stats}
                bonus={points}
                points={contenu.repartition.points}
                max={contenu.repartition.max}
                onChange={setPoints}
              />
              <button type="button" className="btn-play" onClick={commencer} disabled={!heros || enCours}>
                {enCours ? 'Les portes s’ouvrent…' : 'Commencer l’aventure'}
              </button>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
