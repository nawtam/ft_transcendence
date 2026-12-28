import { useJoueur } from '../context/JoueurContext';
import Avatar from './Avatar';

/** Bandeau du joueur : avatar, niveau, expérience. Partagé par le profil et l'aventure solo. */
export default function EnteteProfil({ surAvatar, details }: { surAvatar?: () => void; details?: string }) {
  const { moi, profil } = useJoueur();
  const stats = profil?.stats;
  const pseudo = moi?.username ?? '';

  return (
    <div className="p-player-info">
      <div className="p-avatar-wrapper">
        <span className="p-stat-or">{stats?.xp ?? 0} XP au total</span>
        <span className="p-stat-action">{stats?.parties ?? 0} partie{(stats?.parties ?? 0) > 1 ? 's' : ''} terminée{(stats?.parties ?? 0) > 1 ? 's' : ''}</span>
        {details && <span className="p-lieuActuel">{details}</span>}
        <span className="p-player-rank">{rang(stats?.niveau ?? 1)}</span>
        {surAvatar ? (
          <button type="button" className="p-avatar p-avatar--bouton" onClick={surAvatar} aria-label="Changer d’emblème" title="Changer d’emblème">
            <Avatar pseudo={pseudo} embleme={profil?.avatar} taille={84} />
          </button>
        ) : (
          <div className="p-avatar"><Avatar pseudo={pseudo} embleme={profil?.avatar} taille={84} /></div>
        )}
        <div className="p-level-badge">Niv. {profil?.niveau ?? 1}</div>
      </div>

      <span className="p-player-pseudo">{pseudo}</span>
      <span className="p-player-classe">Aventurier</span>

      <div className="p-player-xp-row">
        <div className="p-xp-barre-fond">
          <div className="p-xp-barre-remplie" style={{ width: `${stats ? (stats.xpNiveau / stats.xpParNiveau) * 100 : 0}%` }}></div>
        </div>
      </div>
      <div className="profil-txt-xp">
        <span className="p-xp-text">Expérience</span>
        <span className="p-xp-text">{stats ? `${stats.xpNiveau}/${stats.xpParNiveau}` : '…'}</span>
      </div>
    </div>
  );
}

const RANGS: [number, string][] = [[10, 'Légende'], [6, 'Champion'], [3, 'Chevalier errant'], [1, 'Écuyer']];
export const rang = (niveau: number) => RANGS.find(([seuil]) => niveau >= seuil)![1];
