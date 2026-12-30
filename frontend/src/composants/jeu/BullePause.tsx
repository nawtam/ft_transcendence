import { useEffect, useRef, useState } from 'react';
import { Hourglass, LogOut, Save } from 'lucide-react';
import { messageErreur } from '../../connexion/partie';
import type { Pause } from '../../connexion/partie';
import Modale from '../Modale';
import '../../css/multi/BullePause.css';

interface BullePauseProps {
  pause: Pause;
  nomPropose: string;
  /** Change quand le joueur redemande ses choix depuis le bandeau. */
  rappel: number;
  /** Réponse du serveur à la sauvegarde demandée pendant cette pause, ou null. */
  resultat: { ok: boolean; error?: string } | null;
  onSauvegarder: (nom: string) => void;
  onQuitter: () => Promise<void>;
}

type Etape = 'choix' | 'sauver' | 'avertir' | 'attente';

const liste = new Intl.ListFormat('fr', { type: 'conjunction' });

/** Un seul joueur à la table : l'histoire s'arrête jusqu'à ce qu'il décide, ou que quelqu'un revienne. */
export default function BullePause({ pause, nomPropose, rappel, resultat, onSauvegarder, onQuitter }: BullePauseProps) {
  const [etape, setEtape] = useState<Etape>('choix');
  const [saisi, setNom] = useState<string | null>(null);
  // La proposition suit le lieu affiché tant que le joueur n'a rien écrit.
  const nom = saisi ?? nomPropose;
  const [erreur, setErreur] = useState('');
  const [enDepart, setEnDepart] = useState(false);

  const absents = liste.format(pause.absents.map((a) => a.username));
  const inscrits = pause.absents.filter((a) => !a.quitte).map((a) => a.username);
  const sauvee = Boolean(resultat?.ok);
  const attendre = () => setEtape('attente');
  // Rien ne bouge pendant la pause : une fois sauvegardée, il n'y a plus rien à perdre.
  const proposer = () => setEtape(sauvee ? 'sauver' : 'choix');

  const dernierRappel = useRef(rappel);
  useEffect(() => {
    if (dernierRappel.current === rappel) return;
    dernierRappel.current = rappel;
    proposer();
  }, [rappel]);

  const quitter = async () => {
    setErreur('');
    setEnDepart(true);
    try {
      await onQuitter();
    } catch (err) {
      setErreur(messageErreur(err));
      setEnDepart(false);
    }
  };

  if (etape === 'attente') {
    return (
      <div className="attente" role="status">
        <Hourglass size={18} aria-hidden="true" />
        <p>En attente de {absents || 'compagnons'}</p>
        <button type="button" onClick={proposer}>
          Changer d’avis
        </button>
      </div>
    );
  }

  const alerte = erreur && (
    <p className="modale__erreur" role="alert">
      {erreur}
    </p>
  );

  if (etape === 'avertir') {
    return (
      <Modale titre="Quitter sans sauvegarder" onFermer={() => setEtape('choix')}>
        <p className="modale__texte">
          {pause.dernier
            ? 'Tu es le dernier joueur : la partie se fermera pour tout le monde, et tout ce qui n’a pas été sauvegardé sera perdu.'
            : `Ce moment ne sera pas sauvegardé. La partie restera ouverte : ${liste.format(inscrits)} ${inscrits.length > 1 ? 'peuvent' : 'peut'} encore y revenir.`}
        </p>
        {alerte}
        <div className="modale__actions">
          <button type="button" className="bouton" onClick={() => setEtape('choix')}>
            Revenir
          </button>
          <button type="button" className="bouton bouton--danger" onClick={quitter} disabled={enDepart}>
            Quitter quand même
          </button>
        </div>
      </Modale>
    );
  }

  if (etape === 'sauver') {
    return (
      <Modale
        titre={sauvee ? 'Partie sauvegardée' : 'Sauvegarder la partie'}
        onFermer={sauvee ? attendre : () => setEtape('choix')}
      >
        {sauvee ? (
          <>
            <p className="modale__texte">Tu la retrouveras dans ta page Sauvegardes. Et maintenant&nbsp;?</p>
            {alerte}
            <div className="modale__actions">
              <button type="button" className="bouton" onClick={attendre}>
                Attendre
              </button>
              <button type="button" className="bouton bouton--plein" onClick={quitter} disabled={enDepart}>
                Quitter la partie
              </button>
            </div>
          </>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              onSauvegarder(nom.trim());
            }}
          >
            <div className="modale__champ">
              <label htmlFor="nom-pause">Nom de la sauvegarde</label>
              <input
                id="nom-pause"
                type="text"
                maxLength={60}
                value={nom}
                onChange={(event) => setNom(event.target.value)}
              />
            </div>
            {resultat?.error && (
              <p className="modale__erreur" role="alert">
                {resultat.error}
              </p>
            )}
            <button type="submit" className="modale__valider" disabled={!nom.trim()}>
              Sauvegarder
            </button>
          </form>
        )}
      </Modale>
    );
  }

  return (
    <Modale titre="Il ne reste que toi" onFermer={attendre}>
      <p className="modale__texte">
        L’histoire ne peut pas avancer avec un seul joueur.
        {absents && ` Tu peux attendre ${absents} : chacun reprendra là où il en était.`}
      </p>
      <div className="choix-pause">
        <button type="button" onClick={() => setEtape('sauver')}>
          <Save size={20} aria-hidden="true" />
          <span>
            Sauvegarder la partie
            <small>Puis choisir de quitter ou d’attendre</small>
          </span>
        </button>
        <button type="button" onClick={attendre}>
          <Hourglass size={20} aria-hidden="true" />
          <span>
            Attendre le retour d’un joueur
            <small>Tu peux changer d’avis à tout moment</small>
          </span>
        </button>
        <button type="button" className="choix-pause__quitter" onClick={() => setEtape('avertir')}>
          <LogOut size={20} aria-hidden="true" />
          <span>
            Quitter sans sauvegarder
            <small>{pause.dernier ? 'La progression sera perdue' : 'La partie restera ouverte'}</small>
          </span>
        </button>
      </div>
    </Modale>
  );
}
