import { Link } from 'react-router-dom';
import type { FinPartie } from '../../connexion/partie';
import { duree } from '../ListeSauvegardes';

/** Fin de partie : le texte vient de la quête principale de la base. */
export default function EcranFin({ fin, monId, onRelire }: { fin: FinPartie; monId: string | null; onRelire: () => void }) {
  const gagne = fin.resultat === 'victoire' && (!monId || fin.gagnants.includes(monId));
  return (
    <div className={`ecran-fin ecran-fin--${gagne ? 'victoire' : 'defaite'}`} role="dialog" aria-modal="true" aria-labelledby="titre-fin">
      <div className="ecran-fin__page">
        <h2 id="titre-fin">{gagne ? 'Victoire' : 'Défaite'}</h2>
        <p className="ecran-fin__texte">{fin.texte}</p>
        {fin.cause && fin.joueurs.length > 1 && <p className="ecran-fin__cause">{fin.cause}.</p>}

        <ul className="ecran-fin__joueurs">
          {fin.joueurs.map((j) => (
            <li key={j.id}>
              <strong>{j.personnage}</strong> <span>{j.username}</span>
              <span>{!j.mort ? 'A survécu' : j.mort.cause.includes(j.mort.lieu) ? j.mort.cause : `${j.mort.cause}, ${j.mort.lieu}`}</span>
              <span className="ecran-fin__xp">+{j.xp} XP</span>
            </li>
          ))}
        </ul>
        <p>
          {fin.tours} tour{fin.tours > 1 ? 's' : ''}, {duree(fin.secondes)} de jeu
          {fin.quetes.length > 0 && <>. Quêtes accomplies : {fin.quetes.join(', ')}</>}.
        </p>

        <div className="ecran-fin__actions">
          <Link to={fin.mode === 'solo' ? '/play-Aventure' : '/hub'}>{fin.mode === 'solo' ? 'Nouvelle aventure' : 'Retour aux tables'}</Link>
          {fin.resultat === 'defaite' && <Link to="/sauvegardes">Reprendre une sauvegarde</Link>}
          <button type="button" onClick={onRelire}>Relire le récit</button>
        </div>
      </div>
    </div>
  );
}
