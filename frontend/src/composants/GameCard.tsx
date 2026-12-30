import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { cheminPartie, rejoindrePartie, modeLabels } from '../context/multi/games';
import type { Game, GameMode } from '../context/multi/games';
import { useJoueurConnecte } from '../context/JoueurContext';
import { Globe, Key, UserRound } from 'lucide-react';
import '../css/multi/GameCard.css';

interface PartieCardProps {
  partie: Game;
}

const ClasseParMode: Record<GameMode, string> = {
  cooperatif: 'cooperatif',
  chacunPourSoi: 'chacun-pour-soi',
  equipeVsEquipe: 'equipe-vs-equipe',
};

export default function GameCard({ partie }: PartieCardProps) {
  const navigate = useNavigate();
  const joueur = useJoueurConnecte();
  // Un joueur déjà inscrit peut revenir
  const dejaInscrit = partie.playerIds.map(String).includes(joueur.id);
  const complet = !dejaInscrit && !partie.peutRevenir && partie.joueursActuels >= partie.joueursMax;
  const hote = partie.hote === joueur.id ? 'toi' : (partie.hotePseudo ?? `joueur n° ${partie.hote}`);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState('');

  const rejoindre = async () => {
    if (complet || enCours) return;

    setErreur('');
    setEnCours(true);

    try {
      navigate(cheminPartie(await rejoindrePartie(partie.gameId, { universeId: partie.universeId })));
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Impossible de rejoindre.');
      setEnCours(false);
    }
  };

  return (
    <article className="carte-partie">
      <header className="carte-partie__entete">
        <h3 className="carte-partie__titre">{partie.titre}</h3>
        <span className={`badge-visibilite badge-visibilite--${partie.visibilite}`}>
          {partie.visibilite === 'public' ? <Globe size={12} /> : <Key size={12} />}
          {partie.visibilite === 'public' ? 'Public' : 'Privé'}
        </span>
      </header>

      <p className="carte-partie__hote">Hôte : {hote}</p>
      {erreur && <p className="message-erreur">{erreur}</p>}

      <footer className="carte-partie__pied">
        <div className="carte-partie__infos">
          <span className={`badge-mode badge-mode--${ClasseParMode[partie.mode]}`}>
            {modeLabels[partie.mode]}
          </span>
          <span className="carte-partie__joueurs">
            <UserRound size={15} />
            {partie.joueursActuels}/{partie.joueursMax}
          </span>
        </div>

        <button type="button" className="bouton" onClick={rejoindre} disabled={complet || enCours}>
          {complet
            ? 'Complet'
            : partie.demarree
              ? 'Revenir dans la partie'
              : dejaInscrit
                ? 'Revenir au lobby'
                : 'Rejoindre'}
        </button>
      </footer>
    </article>
  );
}
