import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { envoyerApi, lireApi, messageErreur } from '../connexion/api';
import { creerPartie, modeLabels, type GameMode } from '../context/multi/games';
import { useJoueur } from '../context/JoueurContext';
import type { Joueur } from '../context/SocialContext';
import Modale from './Modale';

interface Table {
  gameId: string;
  titre: string;
  mode: GameMode;
  universeId: string | null;
  playerIds: string[];
  maxPlayers: number;
  started: boolean;
}

/** Choisir à quelle table inviter un ami : une des siennes, ou une nouvelle. */
export default function ModaleInviter({ ami, onFermer }: { ami: Joueur; onFermer: () => void }) {
  const { moi } = useJoueur();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [tables, setTables] = useState<Table[] | null>(null);
  const [message, setMessage] = useState('');
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    let annule = false;
    lireApi<{ games: Table[] }>('/games')
      .then(({ games }) => {
        const miennes = games.filter((g) => moi && g.playerIds?.map(String).includes(moi.id) && !g.playerIds.map(String).includes(ami.id));
        // La table où l'on est assis passe en premier.
        miennes.sort((a, b) => Number(pathname.includes(b.gameId)) - Number(pathname.includes(a.gameId)));
        if (!annule) setTables(miennes);
      })
      .catch((err) => !annule && setErreur(messageErreur(err)));
    return () => {
      annule = true;
    };
  }, [moi, ami.id, pathname]);

  const inviter = async (gameId: string) => {
    const { enLigne } = await envoyerApi<{ enLigne: boolean }>('/invitations', { gameId, userId: ami.id });
    setMessage(enLigne ? `Invitation envoyée à ${ami.pseudo}.` : `${ami.pseudo} est hors ligne et verra l’invitation en revenant.`);
  };

  const agir = async (action: () => Promise<void>) => {
    setErreur('');
    setEnCours(true);
    try {
      await action();
    } catch (err) {
      setErreur(messageErreur(err));
    } finally {
      setEnCours(false);
    }
  };

  const nouvelleTable = () =>
    agir(async () => {
      const partie = await creerPartie('medieval', {
        titre: `Table de ${moi?.username}`,
        mode: 'cooperatif',
        visibilite: 'public',
        joueursMax: 4,
      });
      await inviter(partie.gameId);
      onFermer();
      navigate(`/univers/${partie.universeId}/partie/${partie.gameId}`);
    });

  return (
    <Modale titre={`Inviter ${ami.pseudo}`} onFermer={onFermer}>
      {message ? (
        <p className="modale__texte" role="status">{message}</p>
      ) : (
        <>
          <ul className="liste-joueurs">
            {tables?.map((table) => {
              const complete = table.playerIds.length >= table.maxPlayers;
              return (
                <li key={table.gameId}>
                  <span className="liste-joueurs__nom">
                    {table.titre}
                    <small>{modeLabels[table.mode]} · {table.playerIds.length}/{table.maxPlayers}{table.started ? ' · en cours' : ''}</small>
                  </span>
                  <button type="button" disabled={complete || enCours} onClick={() => agir(() => inviter(table.gameId))}>
                    {complete ? 'Complète' : 'Inviter'}
                  </button>
                </li>
              );
            })}
            {tables?.length === 0 && <li className="liste-joueurs__vide">Tu n’es assis à aucune table pour l’instant.</li>}
          </ul>
          {erreur && <p className="modale__erreur" role="alert">{erreur}</p>}
          <button type="button" className="modale__valider" onClick={nouvelleTable} disabled={enCours}>
            Ouvrir une nouvelle table
          </button>
        </>
      )}
    </Modale>
  );
}
