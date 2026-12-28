import { Swords, Trophy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useJoueur } from '../context/JoueurContext';
import Avatar from './Avatar';
import '../css/Header.css';

/** En-tête commun : le nom du jeu, puis le joueur connecté et son menu. */
function Header() {
  const { moi, profil, pret, deconnecter } = useJoueur();
  const [menuOuvert, setMenuOuvert] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!menuOuvert) return;
    const fermer = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !menuRef.current?.contains(event.target as Node)) {
        setMenuOuvert(false);
      }
    };
    document.addEventListener('mousedown', fermer);
    document.addEventListener('keydown', fermer);
    return () => {
      document.removeEventListener('mousedown', fermer);
      document.removeEventListener('keydown', fermer);
    };
  }, [menuOuvert]);

  if (!pret || !moi) {
    return (
      <header className="header">
        <Link to="/" className="Transcendence">Transcendence</Link>
        {pret && <Link to="/connexion" className="btn-connexion">Connexion</Link>}
      </header>
    );
  }

  const quitter = async (destination: string) => {
    setMenuOuvert(false);
    await deconnecter();
    navigate(destination);
  };
  const stats = profil?.stats;

  return (
    <header className="header-connecte">
      <Link to="/" className="site-name">Transcendence</Link>

      <div className="header-right">
        <div className="header-stats">
          <span className="stat-item" title="Parties terminées">
            <Swords className="stat-icon stat-icon-gold" />
            {stats?.parties ?? 0}
          </span>
          <span className="stat-divider"></span>
          <span className="stat-item" title="Victoires">
            <Trophy className="stat-icon stat-icon-mana" />
            {stats?.victoires ?? 0}
          </span>
        </div>

        <div className="header-menu" ref={menuRef}>
          <button
            type="button"
            className="header-player"
            aria-haspopup="menu"
            aria-expanded={menuOuvert}
            onClick={() => setMenuOuvert(!menuOuvert)}
          >
            <span className="avatar-wrapper">
              <Avatar pseudo={moi.username} embleme={profil?.avatar} taille={44} />
              <span className="level-badge">Niv. {profil?.niveau ?? 1}</span>
            </span>
            <span className="player-info">
              <span className="player-pseudo">{moi.username}</span>
              <span className="player-classe">Aventurier</span>
              <span className="player-xp-row">
                <span className="xp-barre-fond">
                  <span
                    className="xp-barre-remplie"
                    style={{ width: `${stats ? (stats.xpNiveau / stats.xpParNiveau) * 100 : 0}%` }}
                  ></span>
                </span>
                <span className="xp-text">
                  {stats ? `${stats.xpNiveau}/${stats.xpParNiveau} XP` : '…'}
                </span>
              </span>
            </span>
          </button>

          {menuOuvert && (
            <div className="dropdown-menu" role="menu">
              <Link to="/Profil" className="dropdown-item" role="menuitem">Mon profil</Link>
              <Link to="/sauvegardes" className="dropdown-item" role="menuitem">Sauvegardes</Link>
              <button type="button" className="dropdown-item" role="menuitem" onClick={() => quitter('/connexion')}>
                Changer de compte
              </button>
              <div className="dropdown-divider"></div>
              <button
                type="button"
                className="dropdown-item dropdown-item-danger"
                role="menuitem"
                onClick={() => quitter('/')}
              >
                Déconnexion
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default Header;
