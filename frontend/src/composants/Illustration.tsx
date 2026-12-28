import { useState } from 'react';
import { dessin, type GenreFigurine } from './jeu/Figurine';
import { DecorLieu } from './jeu/SceneTheatre';
import '../css/Illustration.css';

interface IllustrationProps {
  /** Adresse écrite dans la fiche de la base. Peut être vide ou pointer vers une image pas encore dessinée. */
  asset?: string;
  genre: GenreFigurine | 'lieu';
  /** Ce qui choisit le dessin de remplacement : classe d'un héros, id d'un lieu, sinon le nom. */
  modele: string;
  nom: string;
  /** Cadrer le visage d'un personnage plutôt que la figurine entière. */
  buste?: boolean;
  className?: string;
}

// Images absentes déjà constatées : on ne les redemande pas à chaque affichage.
const absentes = new Set<string>();

/** L'image de la base si elle existe, sinon la même chose en papier découpé. */
export default function Illustration({ asset, genre, modele, nom, buste = false, className = '' }: IllustrationProps) {
  const [, redessiner] = useState(0);
  const classes = `illustration illustration--${genre} ${className}`;

  if (asset?.startsWith('/') && !absentes.has(asset)) {
    return (
      <img
        src={asset}
        alt={nom}
        className={classes}
        loading="lazy"
        onError={() => {
          absentes.add(asset);
          redessiner((n) => n + 1);
        }}
      />
    );
  }
  if (genre === 'lieu') {
    return <span className={classes} role="img" aria-label={nom}><DecorLieu lieuId={modele} /></span>;
  }
  const image = dessin(genre, modele);
  // Objets : dessinés en bas de leur cadre, on resserre la vue dessus.
  const vue = genre === 'objet' ? '4 62 92 96' : buste ? '14 6 72 72' : '-8 -2 116 158';
  return (
    <svg viewBox={vue} className={classes} role="img" aria-label={nom}>
      <g className="figurine__decoupe">{image}</g>
      <g>{image}</g>
    </svg>
  );
}
