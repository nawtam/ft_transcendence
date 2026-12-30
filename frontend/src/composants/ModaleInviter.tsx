import { useState } from 'react';
import { Link } from 'react-router-dom';
import Modale from './Modale';
import LigneJoueur from './LigneJoueur';
import { inviterDansPartie } from '../back/amis';
import { useSocial } from '../context/SocialContext';

interface ModaleInviterProps {
  gameId: string;
  // Joueurs déjà dans le lobby
  presents: string[];
  onFermer: () => void;
}

const ORDRE = { 'en-ligne': 0, 'en-partie': 1, 'hors-ligne': 2 };

export default function ModaleInviter({ gameId, presents, onFermer }: ModaleInviterProps) {
  const { amis } = useSocial();
  const [invites, setInvites] = useState<string[]>([]);
  const [erreur, setErreur] = useState('');

  const inviter = async (amiId: string) => {
    setErreur('');
    try {
      await inviterDansPartie(amiId, gameId);
      setInvites((precedent) => [...precedent, amiId]);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Invitation impossible.');
    }
  };

  return (
    <Modale titre="Inviter un ami" onFermer={onFermer}>
      {erreur && <p className="modale__erreur">{erreur}</p>}
      {amis.length === 0 ? (
        <p className="modale__texte">
          Tu n'as pas encore d'amis. <Link to="/amis" className="cg-link">Ajoutes-en un</Link>.
        </p>
      ) : (
        <ul className="liste-joueurs modale__liste">
          {[...amis]
            .sort((a, b) => ORDRE[a.presence] - ORDRE[b.presence])
            .map((ami) => (
              <LigneJoueur key={ami.id} joueur={ami}>
                <button
                  type="button"
                  className="bouton"
                  disabled={presents.includes(ami.id) || invites.includes(ami.id)}
                  onClick={() => inviter(ami.id)}
                >
                  {presents.includes(ami.id) ? 'Présent' : invites.includes(ami.id) ? 'Invité' : 'Inviter'}
                </button>
              </LigneJoueur>
            ))}
        </ul>
      )}
    </Modale>
  );
}
