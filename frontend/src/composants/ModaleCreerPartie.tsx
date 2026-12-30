import { useState } from 'react';
import Modale from './Modale';
import { creerPartie, modeLabels, visibilites } from '../context/multi/games';
import type { Game, GameMode, GameVisibility } from '../context/multi/games';
import { useUniverse } from '../context/multi/universeContext';

interface ModaleCreerPartieProps {
  universeId: string;
  onFermer: () => void;
  onCreee: (game: Game) => void;
}

const JOUEURS_MIN = 2;
const JOUEURS_MAX = 4;
const MODES: GameMode[] = ['cooperatif', 'chacunPourSoi', 'equipeVsEquipe'];

export default function ModaleCreerPartie({ universeId, onFermer, onCreee }: ModaleCreerPartieProps) {
  const modesJouables = useUniverse()?.modes ?? [];
  const [titre, setTitre] = useState('');
  const [mode, setMode] = useState<GameMode>(modesJouables[0] ?? 'cooperatif');
  const [visibilite, setVisibilite] = useState<GameVisibility>('public');
  const [joueursMax, setJoueursMax] = useState(4);
  const [enCours, setEnCours] = useState(false);
  const [password, setPassword] = useState('');
  const [erreur, setErreur] = useState('');

  const valider = async () => {
    if (!titre.trim()) return;

    setErreur('');
    setEnCours(true);

    try {
      const game = await creerPartie(
        universeId,
        {
          titre: titre.trim(),
          mode,
          visibilite,
          joueursMax,
          password: visibilite === 'prive' ? password.trim() : undefined,
        },
      );
      onCreee(game);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Création impossible.');
    } finally {
      setEnCours(false);
    }
  };

  return (
    <Modale titre="Créer une partie" onFermer={onFermer}>
      <div className="modale__champ">
        <label htmlFor="titre-partie">Titre</label>
        <input
          id="titre-partie"
          type="text"
          value={titre}
          onChange={(event) => setTitre(event.target.value)}
          maxLength={40}
          placeholder="Le nom de ta partie…"
        />
      </div>

      <div className="modale__champ">
        <label htmlFor="mode-partie">Mode</label>
        <select
          id="mode-partie"
          value={mode}
          onChange={(event) => setMode(event.target.value as GameMode)}
        >
          {MODES.map((valeur) => (
            <option key={valeur} value={valeur} disabled={!modesJouables.includes(valeur)}>
              {modeLabels[valeur]}
              {!modesJouables.includes(valeur) && ' (bientôt)'}
            </option>
          ))}
        </select>
      </div>

      <div className="modale__champ">
        <span className="modale__label">Visibilité</span>
        <div className="modale__visibilite" role="group" aria-label="Visibilité">
          <button
            type="button"
            className={visibilite === 'public' ? 'actif' : ''}
            aria-pressed={visibilite === 'public'}
            onClick={() => setVisibilite('public')}
          >
            {visibilites.public.nom}
          </button>
          <button
            type="button"
            className={visibilite === 'prive' ? 'actif' : ''}
            aria-pressed={visibilite === 'prive'}
            onClick={() => setVisibilite('prive')}
          >
            {visibilites.prive.nom}
          </button>
        </div>
        <p className="modale__aide">{visibilites[visibilite].aide}</p>
      </div>

      {visibilite === 'prive' && (
        <div className="modale__champ">
          <label htmlFor="mdp-partie">Mot de passe (facultatif, 4 caractères minimum)</label>
          <input
            id="mdp-partie"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Pour ceux que tu n’as pas invités…"
            autoComplete="new-password"
          />
        </div>
      )}

      <div className="modale__champ">
        <label htmlFor="joueurs-max">Joueurs max ({JOUEURS_MIN} à {JOUEURS_MAX})</label>
        <input
          id="joueurs-max"
          type="number"
          min={JOUEURS_MIN}
          max={JOUEURS_MAX}
          value={joueursMax}
          onChange={(event) => setJoueursMax(Number(event.target.value))}
          onBlur={() => setJoueursMax((n) => Math.min(JOUEURS_MAX, Math.max(JOUEURS_MIN, n || JOUEURS_MIN)))}
        />
      </div>

      {erreur && <p className="modale__erreur">{erreur}</p>}

      <button
        type="button"
        className="modale__valider"
        onClick={valider}
        disabled={!titre.trim() || enCours}
      >
        {enCours ? 'Création…' : 'Créer la partie'}
      </button>
    </Modale>
  );
}