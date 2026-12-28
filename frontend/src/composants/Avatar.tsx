import type { CSSProperties } from 'react';
import type { Presence } from '../back/types';

interface AvatarProps {
  pseudo: string;
  taille?: number;
  presence?: Presence;
}

export default function Avatar({ pseudo, taille = 42, presence }: AvatarProps) {
  return (
    <span
      className={`avatar-joueur ${presence === 'hors-ligne' ? 'avatar-joueur--hors-ligne' : ''}`}
      style={{ '--taille': `${taille}px` } as CSSProperties}
      aria-hidden="true"
    >
      {pseudo.charAt(0).toUpperCase()}
      {presence && (
        <span className={`avatar-joueur__presence avatar-joueur__presence--${presence}`} />
      )}
    </span>
  );
}
