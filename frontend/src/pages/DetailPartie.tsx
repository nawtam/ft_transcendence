import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { getPartieTerminee } from '../back/joueurs';
import type { DetailPartieTerminee } from '../back/types';
import Avatar from '../composants/Avatar';
import { useJoueurConnecte } from '../context/JoueurContext';
import { libelleMode } from '../context/multi/games';
import { universes } from '../context/multi/universe';
import { dateLongue, duree } from '../utils/dates';
import { labelsResultat } from '../utils/resultats';
import { useTitrePage } from '../utils/useTitrePage';
import '../css/profil/multi.css';
import '../css/DetailPartie.css';

export default function DetailPartie() {
  const { partieId = '' } = useParams<{ partieId: string }>();
  const moi = useJoueurConnecte();
  // undefined = chargement, null = partie inconnue
  const [partie, setPartie] = useState<DetailPartieTerminee | null | undefined>(undefined);
  const [erreur, setErreur] = useState('');
  useTitrePage('Partie terminée');

  useEffect(() => {
    let annule = false;
    setPartie(undefined);
    setErreur('');
    getPartieTerminee(partieId)
      .then((resultat) => {
        if (!annule) setPartie(resultat);
      })
      .catch(() => {
        if (!annule) setErreur('Impossible de charger cette partie.');
      });
    return () => {
      annule = true;
    };
  }, [partieId]);

  if (erreur) return <p className="page-contenu etat-vide">{erreur}</p>;
  if (partie === undefined) return null;
  if (partie === null) {
    return (
      <main className="page-contenu etat-vide">
        <p>Cette partie n'existe pas, ou elle ne concerne ni toi ni tes amis.</p>
        <Link to="/profil" className="lien-retour">
          <ArrowLeft size={15} />
          Retour à ton profil
        </Link>
      </main>
    );
  }

  // Seul l'univers médiéval est jouable pour l'instant.
  const universe = universes.medieval;
  const { resultat } = partie.participants.find((p) => p.id === moi.id) ?? partie.participants[0];

  return (
    <main className="page-contenu">
      <Link to="/profil" className="lien-retour">
        <ArrowLeft size={15} />
        Retour à ton profil
      </Link>

      <header
        className="detail-partie__entete"
        style={{ '--couverture': `url(${universe.cover})` } as CSSProperties}
      >
        <div className="detail-partie__ligne">
          <h1 className="detail-partie__titre">Univers {universe.nom.toLowerCase()}</h1>
          <span className={`multi-resultat multi-resultat--${resultat}`}>{labelsResultat[resultat]}</span>
        </div>
        <p className="detail-partie__infos">
          {libelleMode(partie.mode)} · {dateLongue(partie.joueLe)} · {duree(partie.dureeSec)}
        </p>
      </header>

      <section className="panneau">
        <h2 className="panneau__titre detail-partie__titre-equipe">La compagnie</h2>
        <ul className="liste-joueurs">
          {partie.participants.map((participant) => (
            <li key={participant.id} className="ligne-joueur">
              <Avatar pseudo={participant.pseudo} image={participant.avatar} />
              <div className="ligne-joueur__infos">
                <Link to={`/profil/${participant.pseudo}`} className="ligne-joueur__pseudo">
                  {participant.pseudo}
                </Link>
                <p className="ligne-joueur__detail">
                  {participant.personnage}, {participant.classe.toLowerCase()} · {participant.xp} XP
                </p>
              </div>
              <span className={`multi-resultat multi-resultat--${participant.resultat}`}>
                {labelsResultat[participant.resultat]}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
