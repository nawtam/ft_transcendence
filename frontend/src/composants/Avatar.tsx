import type { CSSProperties } from 'react';
import { Users } from 'lucide-react';
import type { Presence } from '../back/types';

interface AvatarProps {
  pseudo: string;
  // Without an image, the first letter of the name is the default avatar
  image?: string | null;
  taille?: number;
  presence?: Presence;
  // Un groupe de discussion plutôt qu'un joueur
  groupe?: boolean;
}

export default function Avatar({ pseudo, image, taille = 42, presence, groupe = false }: AvatarProps) {
  return (
    <span
      className={`avatar-joueur ${presence === 'hors-ligne' ? 'avatar-joueur--hors-ligne' : ''}`}
      style={{ '--taille': `${taille}px` } as CSSProperties}
      aria-hidden="true"
    >
      {groupe && <Users size={taille * 0.45} />}
      {!groupe && (image ? <img className="avatar-joueur__image" src={image} alt="" /> : pseudo.charAt(0).toUpperCase())}
      {presence && (
        <span className={`avatar-joueur__presence avatar-joueur__presence--${presence}`} />
      )}
    </span>
  );
}
