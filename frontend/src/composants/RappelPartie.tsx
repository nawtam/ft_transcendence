import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { DoorOpen, Swords } from 'lucide-react';
import { cheminPartie, quitterPartie } from '../context/multi/games';
import { useSocial } from '../context/SocialContext';
import ModaleConfirmation from './ModaleConfirmation';
import '../css/RappelPartie.css';

/** Rappelle la partie où le compte est encore inscrit, quand il se promène ailleurs sur le site. */
export default function RappelPartie() {
  const { partie } = useSocial();
  const { pathname } = useLocation();
  const [aConfirmer, setAConfirmer] = useState(false);

  if (!partie || pathname.includes(`/partie/${partie.gameId}`)) return null;

  return (
    <aside className="rappel-partie" aria-label="Partie en cours">
      <Swords size={18} className="rappel-partie__icone" />
      <p className="rappel-partie__texte">
        {partie.enCours ? 'Ta partie' : 'Tu es dans le lobby de'} <strong>« {partie.titre} »</strong>
        {partie.enCours && ' t’attend'}
      </p>
      <Link
        to={cheminPartie({ ...partie, demarree: partie.enCours })}
        className="bouton bouton--plein"
      >
        Y retourner
      </Link>
      <button type="button" className="bouton bouton--danger" onClick={() => setAConfirmer(true)}>
        <DoorOpen size={16} />
        Quitter
      </button>

      {aConfirmer && (
        <ModaleConfirmation
          titre={partie.enCours ? 'Quitter la partie' : 'Quitter le lobby'}
          action="Quitter"
          onConfirmer={() => quitterPartie(partie.gameId)}
          onFermer={() => setAConfirmer(false)}
        >
          {partie.enCours
            ? 'Tu pourras y revenir tant qu’il y reste un joueur. Si tu es le dernier, elle s’arrête, et ce qui n’a pas été sauvegardé est perdu.'
            : 'Ta place sera libérée pour un autre joueur.'}
        </ModaleConfirmation>
      )}
    </aside>
  );
}
