import { useState } from 'react';
import type { CategorieSucces, Succes } from '../back/types';
import '../css/profil/succes.css';

const CATEGORIES: ('Tous' | CategorieSucces)[] = ['Tous', 'Aventure', 'Exploration', 'Combat', 'Compagnie'];

export default function ListeSucces({ succes }: { succes: Succes[] }) {
  const [categorie, setCategorie] = useState<'Tous' | CategorieSucces>('Tous');
  const [seulementADebloquer, setSeulementADebloquer] = useState(false);

  const filtres = succes.filter(
    (s) => (categorie === 'Tous' || s.categorie === categorie) && (!seulementADebloquer || !s.debloque),
  );
  const nombreDebloques = succes.filter((s) => s.debloque).length;
  const pourcentage = succes.length === 0 ? 0 : (nombreDebloques / succes.length) * 100;

  return (
    <div className="contenu-succes">
      <div className="succes-barre-fond">
        <div className="succes-barre" style={{ width: `${pourcentage}%` }} />
      </div>

      <div className="succes-filtres">
        {CATEGORIES.map((valeur) => (
          <button
            key={valeur}
            type="button"
            className={`succes-filtre ${categorie === valeur ? 'actif' : ''}`}
            aria-pressed={categorie === valeur}
            onClick={() => setCategorie(valeur)}
          >
            {valeur}
          </button>
        ))}
        <button
          type="button"
          className={`succes-toggle ${seulementADebloquer ? 'actif' : ''}`}
          aria-pressed={seulementADebloquer}
          onClick={() => setSeulementADebloquer(!seulementADebloquer)}
        >
          À débloquer
        </button>
      </div>

      {filtres.length === 0 && <p className="etat-vide">Tout est débloqué ici.</p>}

      <ul className="succes-grille">
        {filtres.map((s) => (
          <li key={s.id} className={`succes-carte ${s.debloque ? 'debloque' : 'verrouille'}`}>
            <span className="succes-etat" role="img" aria-label={s.debloque ? 'Débloqué' : 'Verrouillé'} />
            <div className="succes-infos">
              <p className="succes-titre">
                {s.nom} <span className={`succes-rarete ${s.rarete}`}>{s.rarete}</span>
              </p>
              <p className="succes-desc">{s.description}</p>
              {s.titreDebloque && (
                <p className="succes-recompense">
                  Titre : <em>{s.titreDebloque}</em>
                </p>
              )}
              {s.progression && (
                <div className="succes-progression">
                  <div className="succes-progression-barre-fond">
                    <div
                      className="succes-progression-barre"
                      style={{ width: `${(s.progression.actuel / s.progression.but) * 100}%` }}
                    />
                  </div>
                  <span className="succes-progression-texte">
                    {s.progression.actuel} / {s.progression.but}
                  </span>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
