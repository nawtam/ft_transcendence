import type { CSSProperties } from 'react';
import { Users } from 'lucide-react';
import type { Presence } from '../back/types';

interface AvatarProps {
  pseudo: string;
  taille?: number;
  presence?: Presence;
  // Un groupe de discussion plutôt qu'un joueur
  groupe?: boolean;
}

export default function Avatar({ pseudo, taille = 42, presence, groupe = false }: AvatarProps) {
  return (
    <span
      className={`avatar-joueur ${presence === 'hors-ligne' ? 'avatar-joueur--hors-ligne' : ''}`}
      style={{ '--taille': `${taille}px` } as CSSProperties}
      aria-hidden="true"
    >
      {groupe ? <Users size={taille * 0.45} /> : pseudo.charAt(0).toUpperCase()}
      {presence && (
        <span className={`avatar-joueur__presence avatar-joueur__presence--${presence}`} />
      )}
    </span>
  );
}
