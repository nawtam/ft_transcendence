import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { envoyerApi, messageErreur } from '../connexion/api';
import { useSocial } from '../context/SocialContext';
import { modeLabels, type GameMode } from '../context/multi/games';

/** Invitations reçues et parties reprises par l'hôte, visibles depuis toutes les pages. */
export default function Avis({ discret }: { discret: boolean }) {
  const { invitations, reprise, oublierReprise } = useSocial();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [erreur, setErreur] = useState('');

  const repondre = async (gameId: string, reponse: 'accept' | 'decline') => {
    setErreur('');
    try {
      const { enCours } = await envoyerApi<{ enCours?: boolean }>(`/invitations/${encodeURIComponent(gameId)}/${reponse}`);
      if (reponse === 'accept') navigate(`/univers/medieval/partie/${gameId}${enCours ? '/jouer' : ''}`);
    } catch (err) {
      setErreur(messageErreur(err));
    }
  };

  const reprendre = reprise && !pathname.includes(reprise.gameId) ? reprise : null;
  if (!invitations.length && !reprendre && !erreur) return null;

  return (
    <div className={`avis${discret ? ' avis--discret' : ''}`} role="status">
      {erreur && (
        <div className="avis__carte">
          <p>{erreur}</p>
          <div className="avis__actions"><button type="button" onClick={() => setErreur('')}>Fermer</button></div>
        </div>
      )}
      {invitations.map((i) => (
        <div className="avis__carte" key={i.gameId}>
          <p>
            <strong>{i.de}</strong> t’invite à sa table «&nbsp;{i.titre}&nbsp;».<br />
            <small>{modeLabels[i.mode as GameMode] ?? i.mode} · {i.places} place{i.places > 1 ? 's' : ''}</small>
          </p>
          <div className="avis__actions">
            <button type="button" onClick={() => repondre(i.gameId, 'accept')}>Rejoindre</button>
            <button type="button" onClick={() => repondre(i.gameId, 'decline')}>Refuser</button>
          </div>
        </div>
      ))}
      {reprendre && (
        <div className="avis__carte">
          <p><strong>{reprendre.de}</strong> reprend la partie «&nbsp;{reprendre.titre}&nbsp;».</p>
          <div className="avis__actions">
            <button type="button" onClick={() => { oublierReprise(); navigate(`/univers/medieval/partie/${reprendre.gameId}/jouer`); }}>Rejoindre</button>
            <button type="button" onClick={oublierReprise}>Plus tard</button>
          </div>
        </div>
      )}
    </div>
  );
}
