import type { ReactNode } from 'react';
import '../css/Avatar.css';

// Emblèmes dessinés ici même : rien à téléverser, donc aucun fichier à filtrer.
// La liste des noms autorisés est celle de services/game/src/social/service.js.
const EMBLEMES: Record<string, { nom: string; dessin: ReactNode }> = {
  epee: { nom: 'Épée', dessin: <path d="M24 5 L28 11 V30 H35 V34 H27 V42 H21 V34 H13 V30 H20 V11 Z" /> },
  bouclier: { nom: 'Bouclier', dessin: <path d="M24 5 L40 10 V24 Q39 36 24 43 Q9 36 8 24 V10 Z M24 11 V37 Q33 32 34 23 V14 Z" fillRule="evenodd" /> },
  couronne: { nom: 'Couronne', dessin: <path d="M6 15 L15 24 L24 9 L33 24 L42 15 L38 35 H10 Z M10 38 H38 V42 H10 Z" /> },
  dragon: { nom: 'Dragon', dessin: <path d="M8 40 Q9 22 18 15 L14 5 L23 11 L28 6 L30 13 Q38 16 43 25 L38 30 L28 27 Q24 31 27 42 Z M29 18 L34 21 L29 22 Z" fillRule="evenodd" /> },
  flamme: { nom: 'Flamme', dessin: <path d="M25 4 Q37 16 37 28 Q37 43 24 43 Q11 43 11 29 Q11 21 17 16 Q17 23 21 24 Q19 12 25 4 Z M24 27 Q18 33 19 37 Q21 41 24 41 Q29 40 29 35 Q29 31 24 27 Z" fillRule="evenodd" /> },
  lune: { nom: 'Lune', dessin: <path d="M30 5 Q15 9 15 24 Q15 39 30 43 Q8 46 7 24 Q8 2 30 5 Z M33 15 L35 21 L41 23 L35 25 L33 31 L31 25 L25 23 L31 21 Z" /> },
  fleur: { nom: 'Fleur', dessin: <path d="M24 5 Q31 12 27 18 Q35 15 40 22 Q34 29 27 25 V31 Q35 28 39 34 Q32 39 27 36 V43 H21 V36 Q14 39 9 34 Q14 28 21 31 V25 Q13 29 8 22 Q13 15 21 18 Q17 12 24 5 Z" /> },
  tour: { nom: 'Tour', dessin: <path d="M11 6 H17 V11 H21 V6 H27 V11 H31 V6 H37 V17 L33 21 V38 H37 V43 H11 V38 H15 V21 L11 17 Z M21 43 V33 Q24 28 27 33 V43 Z" fillRule="evenodd" /> },
  loup: { nom: 'Loup', dessin: <path d="M9 5 L19 14 H29 L39 5 L40 23 L34 33 L24 43 L14 33 L8 23 Z M16 22 L22 26 L17 27 Z M32 22 L26 26 L31 27 Z M21 36 H27 L24 39 Z" fillRule="evenodd" /> },
  grimoire: { nom: 'Grimoire', dessin: <path d="M23 12 Q15 6 6 9 V37 Q15 34 23 40 Z M25 12 Q33 6 42 9 V37 Q33 34 25 40 Z" /> },
  potion: { nom: 'Potion', dessin: <path d="M18 5 H30 V10 H28 V18 Q39 23 39 32 Q39 43 24 43 Q9 43 9 32 Q9 23 20 18 V10 H18 Z M14 31 H34 Q33 25 26 22 V14 H22 V22 Q15 25 14 31 Z" fillRule="evenodd" /> },
  corbeau: { nom: 'Corbeau', dessin: <path d="M5 16 L16 13 Q20 6 27 9 Q32 11 32 18 L43 40 L32 36 L30 42 L27 36 Q15 35 14 21 Z M21 14 A2 2 0 1 0 21.1 14 Z" fillRule="evenodd" /> },
};

export const nomEmbleme = (cle: string) => EMBLEMES[cle]?.nom ?? cle;

interface AvatarProps {
  pseudo: string;
  embleme?: string | null;
  /** Sans l'emblème choisi, l'initiale du pseudo. */
  taille?: number;
  eteint?: boolean;
}

export default function Avatar({ pseudo, embleme, taille = 34, eteint = false }: AvatarProps) {
  const image = embleme ? EMBLEMES[embleme] : undefined;
  return (
    <span
      className={`avatar-joueur${image ? ' avatar-joueur--embleme' : ''}${eteint ? ' avatar-joueur--eteint' : ''}`}
      style={{ width: taille, height: taille, fontSize: taille * 0.42 }}
      aria-hidden="true"
    >
      {image ? <svg viewBox="0 0 48 48">{image.dessin}</svg> : (pseudo.charAt(0) || '?').toUpperCase()}
    </span>
  );
}
