import { useEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, Globe, LogOut, Mail, Save, Settings, Trophy, UserRound, Users } from 'lucide-react';
import { useJoueur } from '../context/JoueurContext';
import type { Joueur } from '../context/JoueurContext';
import { useSocial } from '../context/SocialContext';
import Avatar from './Avatar';
import LigneMessage from './LigneMessage';
import NotificationLigne from './NotificationLigne';
import { useNouvelles } from '../utils/useNouvelles';
import '../css/Header.css';

export default function Header() {
  const { joueur } = useJoueur();

  return (
    <header className="header">
      <Link to="/" className="site-name">
        Transcendence
      </Link>
      {joueur && <NavigationConnectee joueur={joueur} />}
    </header>
  );
}

function NavigationConnectee({ joueur }: { joueur: Joueur }) {
  const { pathname } = useLocation();

  return (
    <>
      <nav className="navigation" aria-label="Navigation principale">
        <LienNavigation to="/" icone={<Globe />} actif={pathname === '/' || pathname.startsWith('/univers')}>
          Univers
        </LienNavigation>
        <LienNavigation to="/classement" icone={<Trophy />}>
          Classement
        </LienNavigation>
        <LienNavigation to="/sauvegardes" icone={<Save />}>
          Sauvegardes
        </LienNavigation>
      </nav>
      <div className="header-right">
        <MenuNotifications />
        <MenuJoueur joueur={joueur} />
      </div>
    </>
  );
}

interface LienNavigationProps {
  to: string;
  icone: ReactNode;
  actif?: boolean;
  children: string;
}

function LienNavigation({ to, icone, actif, children }: LienNavigationProps) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `navigation__lien ${(actif ?? isActive) ? 'navigation__lien--actif' : ''}`
      }
    >
      <span className="navigation__icone">{icone}</span>
      {children}
    </NavLink>
  );
}

// Ferme un menu 
function useMenu(ref: RefObject<HTMLDivElement | null>) {
  const [ouvert, setOuvert] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => setOuvert(false), [pathname]);

  useEffect(() => {
    if (!ouvert) return;
    const surClic = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOuvert(false);
    };
    const surTouche = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOuvert(false);
    };
    document.addEventListener('mousedown', surClic);
    document.addEventListener('keydown', surTouche);
    return () => {
      document.removeEventListener('mousedown', surClic);
      document.removeEventListener('keydown', surTouche);
    };
  }, [ouvert, ref]);

  return [ouvert, setOuvert] as const;
}

function MenuNotifications() {
  const ref = useRef<HTMLDivElement>(null);
  const [ouvert, setOuvert] = useMenu(ref);
  const { conversations, notifications, notificationsNonLues } = useSocial();
  const nouvelles = useNouvelles(ouvert);
  // Une conversation compte une fois, quel que soit le nombre de messages.
  const aLire = conversations.filter((c) => c.nonLus > 0);
  const total = notificationsNonLues + aLire.length;

  return (
    <div className="menu" ref={ref}>
      <button
        type="button"
        className="menu__cloche"
        aria-label={total > 0 ? `Notifications, ${total} non lues` : 'Notifications'}
        aria-expanded={ouvert}
        onClick={() => setOuvert(!ouvert)}
      >
        <Bell size={20} />
        {total > 0 && <span className="compteur">{total}</span>}
      </button>
      {ouvert && (
        <div className="dropdown-menu dropdown-menu--notifications">
          {notifications.length + aLire.length === 0 ? (
            <p className="etat-vide">Aucune notification pour le moment.</p>
          ) : (
            <ul className="notifications-apercu">
              {aLire.slice(0, 3).map((c) => (
                <LigneMessage key={c.id} conversation={c} onNaviguer={() => setOuvert(false)} />
              ))}
              {notifications.slice(0, 5).map((n) => (
                <NotificationLigne
                  key={n.id}
                  notification={n}
                  nouvelle={nouvelles.has(n.id)}
                  onNaviguer={() => setOuvert(false)}
                />
              ))}
            </ul>
          )}
          <Link to="/notifications" className="dropdown-menu__pied" onClick={() => setOuvert(false)}>
            Toutes les notifications
          </Link>
        </div>
      )}
    </div>
  );
}

function MenuJoueur({ joueur }: { joueur: Joueur }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ouvert, setOuvert] = useMenu(ref);
  const { deconnecter } = useJoueur();
  const { demandes, messagesNonLus, myAvatar } = useSocial();
  const demandesRecues = demandes.filter((d) => d.sens === 'recue').length;
  const navigate = useNavigate();

  const quitter = async () => {
    // On quitte la page protégée d'abord sinon RequireAuth renverrait à la connexion
    navigate('/');
    await deconnecter();
  };

  return (
    <div className="menu" ref={ref}>
      <button
        type="button"
        className="header-player"
        aria-label={`Menu de ${joueur.pseudo}`}
        aria-expanded={ouvert}
        onClick={() => setOuvert(!ouvert)}
      >
        <Avatar pseudo={joueur.pseudo} image={myAvatar} taille={38} />
        <span className="player-info">
          <span className="player-pseudo">{joueur.pseudo}</span>
          <span className="player-titre">{joueur.titre}</span>
        </span>
        <ChevronDown size={16} className="header-player__chevron" />
      </button>
      {ouvert && (
        <div className="dropdown-menu">
          <Link to="/profil" className="dropdown-item" onClick={() => setOuvert(false)}>
            <UserRound size={16} />
            Mon profil
          </Link>
          <Link to="/amis" className="dropdown-item" onClick={() => setOuvert(false)}>
            <Users size={16} />
            Amis
            {demandesRecues > 0 && <span className="compteur">{demandesRecues}</span>}
          </Link>
          <Link to="/messages" className="dropdown-item" onClick={() => setOuvert(false)}>
            <Mail size={16} />
            Messages
            {messagesNonLus > 0 && <span className="compteur">{messagesNonLus}</span>}
          </Link>
          <Link to="/parametres" className="dropdown-item" onClick={() => setOuvert(false)}>
            <Settings size={16} />
            Paramètres
          </Link>
          <div className="dropdown-divider" />
          <button type="button" className="dropdown-item dropdown-item-danger" onClick={quitter}>
            <LogOut size={16} />
            Déconnexion
          </button>
        </div>
      )}
    </div>
  );
}