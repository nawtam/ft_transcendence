import { Link } from 'react-router-dom';
import type { CSSProperties } from 'react';
import { useEffect, useState } from 'react';
import type { Universe } from '../context/multi/universe';
import { getGamesByUniverse } from '../context/multi/games';
import '../css/multi/UniversCard.css';

interface UniverseCardProps {
  universe: Universe;
}


export function UniverseCard({ universe }: UniverseCardProps) {
  if (!universe.disponible) {
    return (
      <div
        className="universe-card universe-card--indisponible"
        style={{ backgroundImage: `url(${universe.cover})` }}
      >
        <div className="universe-card__content">
          <h3 className="universe-card__titre">{universe.nom}</h3>
          <p className="universe-card__description">{universe.description}</p>
        </div>
      </div>
    );
  }
  return <UniversOuvert universe={universe} />;
}

function UniversOuvert({ universe }: UniverseCardProps) {

  const [enAttente, setEnAttente] = useState<number | null>(null);

  useEffect(() => {
    let annule = false;

    getGamesByUniverse(universe.id)
      .then((liste) => {
        if (!annule) setEnAttente(liste.filter((partie) => !partie.demarree).length);
      })
      .catch(() => undefined);

    return () => {
      annule = true;
    };
  }, [universe.id]);

  return (
    <Link
      to={`/univers/${universe.id}`}
      className="univers-ouvert"
      style={{ '--couverture': `url(${universe.cover})` } as CSSProperties}
    >
      <div className="univers-ouvert__contenu">
        {enAttente !== null && (
          <span className="universe-card__badge">
            {enAttente === 0
              ? 'Aucune partie en attente'
              : `${enAttente} ${enAttente > 1 ? 'parties' : 'partie'} en attente`}
          </span>
        )}
        <h2 className="univers-ouvert__titre">{universe.nom}</h2>
        <p className="univers-ouvert__description">{universe.description}</p>
        <p className="univers-ouvert__ambiance">« {universe.ambiance} »</p>
        <span className="univers-ouvert__entrer">Entrer →</span>
      </div>
    </Link>
  );
}
