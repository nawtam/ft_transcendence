import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useUniverse } from '../../context/multi/universeContext';
import type { Universe } from '../../context/multi/universe';
import { cheminPartie, getGamesByUniverse, modeLabels } from '../../context/multi/games';
import type { Game, GameMode } from '../../context/multi/games';
import GameCard from '../../composants/GameCard';
import ModaleCreerPartie from '../../composants/ModaleCreerPartie';
import ModaleRejoindrePartie from '../../composants/ModaleRejoindrePartie';
import { useTitrePage } from '../../utils/useTitrePage';
import { ArrowLeft, Plus, Key } from 'lucide-react';
import '../../css/multi/universePage.css';

type FiltreMode = 'tous' | GameMode;

const modesFiltres = Object.keys(modeLabels) as GameMode[];

// La liste des tables change sans arrêt : on la relit régulièrement.
const INTERVALLE_ACTUALISATION = 10_000;

export default function UniversePage() {
  const universe = useUniverse();
  useTitrePage(universe?.nom);

  if (!universe?.disponible) {
    return (
      <main className="page-contenu etat-vide">
        <p>{universe ? `L'univers ${universe.nom} n'est pas encore ouvert.` : 'Univers introuvable.'}</p>
        <Link to="/" className="lien-retour">
          <ArrowLeft size={15} />
          Retour aux univers
        </Link>
      </main>
    );
  }
  return <TablesOuvertes universe={universe} />;
}

function TablesOuvertes({ universe }: { universe: Universe }) {
  const navigate = useNavigate();
  const [filtre, setFiltre] = useState<FiltreMode>('tous');
  const [modaleCreerOuverte, setModaleCreerOuverte] = useState(false);
  const [modaleRejoindreOuverte, setModaleRejoindreOuverte] = useState(false);
  // null = premier chargement
  const [parties, setParties] = useState<Game[] | null>(null);
  const [erreur, setErreur] = useState('');

  const charger = useCallback(async () => {
    try {
      setParties(await getGamesByUniverse(universe.id));
      setErreur('');
    } catch {
      setErreur('Impossible de charger les parties. Nouvel essai dans quelques secondes.');
    }
  }, [universe.id]);

  useEffect(() => {
    charger();
    const minuteur = setInterval(charger, INTERVALLE_ACTUALISATION);
    return () => clearInterval(minuteur);
  }, [charger]);

  const partiesFiltrees = useMemo(
    () => (parties ?? []).filter((partie) => filtre === 'tous' || partie.mode === filtre),
    [parties, filtre],
  );

  const allerAuLobby = (game: Game) => navigate(cheminPartie(game));
  const nombre = parties?.filter((partie) => !partie.demarree).length ?? 0;

  return (
    <main
      className="page-univers"
      style={{ '--image-fond': `url(${universe.cover})` } as CSSProperties}
    >
      <div className="page-univers__contenu">
        <Link to="/" className="lien-retour">
          <ArrowLeft size={15} />
          Retour aux univers
        </Link>

        <div className="page-univers__entete">
          <div className="page-univers__titre-bloc">
            <p className="page-univers__label">Univers {universe.nom}</p>
            <h1 className="page-univers__titre">Parties en cours</h1>
            {parties && (
              <p className="page-univers__sous-titre">
                {nombre === 0
                  ? "Aucune table ouverte pour l'instant."
                  : nombre === 1
                    ? 'Une table ouverte : rejoins-la ou crée la tienne.'
                    : `${nombre} tables ouvertes : rejoins-en une ou crée la tienne.`}
              </p>
            )}
          </div>

          <div className="page-univers__actions">
            <button type="button" className="bouton" onClick={() => setModaleCreerOuverte(true)}>
              <Plus size={16} />
              Créer une partie
            </button>
            <button
              type="button"
              className="bouton bouton--violet"
              onClick={() => setModaleRejoindreOuverte(true)}
            >
              <Key size={15} />
              Rejoindre avec un code
            </button>
          </div>
        </div>

        <div className="page-univers__filtres" role="group" aria-label="Filtrer par mode">
          <button
            type="button"
            className={`filtre-mode ${filtre === 'tous' ? 'filtre-mode--actif' : ''}`}
            aria-pressed={filtre === 'tous'}
            onClick={() => setFiltre('tous')}
          >
            Tous les modes
          </button>
          {modesFiltres.map((mode) => {
            const jouable = universe.modes.includes(mode);
            return (
              <button
                key={mode}
                type="button"
                className={`filtre-mode ${filtre === mode ? 'filtre-mode--actif' : ''}`}
                aria-pressed={filtre === mode}
                disabled={!jouable}
                onClick={() => setFiltre(mode)}
              >
                {modeLabels[mode]}
                {!jouable && <span className="filtre-mode__bientot">Bientôt</span>}
              </button>
            );
          })}
        </div>

        {erreur && <p className="message-erreur page-univers__erreur">{erreur}</p>}

        {parties === null ? (
          !erreur && <p className="etat-vide">Chargement des parties…</p>
        ) : partiesFiltrees.length > 0 ? (
          <div className="page-univers__grille">
            {partiesFiltrees.map((partie) => (
              <GameCard key={partie.gameId} partie={partie} />
            ))}
          </div>
        ) : (
          <p className="etat-vide">Personne n'attend ici. Crée une partie et invite tes amis.</p>
        )}
      </div>

      {modaleCreerOuverte && (
        <ModaleCreerPartie
          universeId={universe.id}
          onFermer={() => setModaleCreerOuverte(false)}
          onCreee={allerAuLobby}
        />
      )}

      {modaleRejoindreOuverte && (
        <ModaleRejoindrePartie
          onFermer={() => setModaleRejoindreOuverte(false)}
          onRejointe={allerAuLobby}
        />
      )}
    </main>
  );
}
