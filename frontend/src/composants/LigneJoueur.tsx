import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { JoueurPublic, Presence } from '../back/types';
import Avatar from './Avatar';

export const labelsPresence: Record<Presence, string> = {
  'en-ligne': 'En ligne',
  'en-partie': 'En partie',
  'hors-ligne': 'Hors ligne',
};

interface LigneJoueurProps {
  joueur: JoueurPublic;
  detail?: ReactNode;
  masquerPresence?: boolean;
  boutonsLarges?: boolean;
  children?: ReactNode;
}

export default function LigneJoueur({
  joueur,
  detail,
  masquerPresence = false,
  boutonsLarges = false,
  children,
}: LigneJoueurProps) {
  return (
    <li className={`ligne-joueur ${boutonsLarges ? 'ligne-joueur--boutons' : ''}`}>
      <Avatar pseudo={joueur.pseudo} image={joueur.avatar} presence={masquerPresence ? undefined : joueur.presence} />
      <div className="ligne-joueur__infos">
        <Link to={`/profil/${joueur.pseudo}`} className="ligne-joueur__pseudo">
          {joueur.pseudo}
        </Link>
        <p className="ligne-joueur__detail">
          {detail ?? (
            <>
              <em>{joueur.titre}</em> · {labelsPresence[joueur.presence]}
            </>
          )}
        </p>
      </div>
      {children && <div className="ligne-joueur__actions">{children}</div>}
    </li>
  );
}
