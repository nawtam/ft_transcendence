import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, X } from 'lucide-react';
import { getPartieTerminee } from '../back/joueurs';
import type { DetailPartieTerminee } from '../back/types';
import LigneJoueur from '../composants/LigneJoueur';
import { modeLabels } from '../context/multi/games';
import { universes } from '../context/multi/universe';
import { dateLongue, duree } from '../utils/dates';
import { labelsResultat } from '../utils/resultats';
import { useTitrePage } from '../utils/useTitrePage';
import '../css/profil/multi.css';
import '../css/DetailPartie.css';

export default function DetailPartie() {
  const { partieId = '' } = useParams<{ partieId: string }>();
  // undefined = chargement, null = partie inconnue
  const [partie, setPartie] = useState<DetailPartieTerminee | null | undefined>(undefined);
  const [erreur, setErreur] = useState('');
  useTitrePage(partie?.titre);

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
        <p>Cette partie n'existe pas.</p>
        <Link to="/profil" className="lien-retour">
          <ArrowLeft size={15} />
          Retour à ton profil
        </Link>
      </main>
    );
  }

  const universe = universes[partie.universeId];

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
          <h1 className="detail-partie__titre">{partie.titre}</h1>
          <span className={`multi-resultat multi-resultat--${partie.resultat}`}>
            {labelsResultat[partie.resultat]}
          </span>
        </div>
        <p className="detail-partie__infos">
          {universe.nom} · {modeLabels[partie.mode]} · {dateLongue(partie.joueLe)} · {duree(partie.dureeSec)}
        </p>
      </header>

      <div className="detail-partie__grille">
        <div className="detail-partie__colonne">
          <section className="panneau detail-partie__panneau">
            <h2 className="panneau__titre">Le récit du maître du jeu</h2>
            <p className="detail-partie__recit">{partie.recit}</p>
          </section>

          <section className="panneau detail-partie__panneau">
            <h2 className="panneau__titre">{partie.objectif}</h2>
            <ol className="etapes">
              {partie.etapes.map((etape) => (
                <li key={etape.texte} className={`etape ${etape.reussie ? 'etape--reussie' : ''}`}>
                  <span className="etape__icone" role="img" aria-label={etape.reussie ? 'Réussie' : 'Manquée'}>
                    {etape.reussie ? <Check size={15} /> : <X size={15} />}
                  </span>
                  <span>
                    {etape.texte}
                    {etape.facultative && <em> (facultatif)</em>}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <section className="panneau">
          <h2 className="panneau__titre detail-partie__titre-equipe">La compagnie</h2>
          <ul className="liste-joueurs">
            {partie.participants.map(({ joueur, personnage, classe }) => (
              <LigneJoueur key={joueur.id} joueur={joueur} masquerPresence detail={`${personnage}, ${classe}`} />
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
