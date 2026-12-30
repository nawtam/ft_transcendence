import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { cheminConversation } from '../back/messages';
import type { Annonce } from '../back/types';
import { useSocial } from '../context/SocialContext';
import { usePageVisible } from '../utils/usePageVisible';
import LigneMessage from './LigneMessage';
import NotificationLigne from './NotificationLigne';
import '../css/Annonces.css';

const DUREE_MS = 8000;

/** Messages et notifications qui viennent d'arriver, montrés sur toutes les pages, même en jeu. */
export default function Annonces() {
  const { annonces, notifications, retirerAnnonce } = useSocial();
  const { pathname } = useLocation();
  const visible = usePageVisible();

  // Inutile d'annoncer un message déjà sous les yeux, ou une notification déjà traitée.
  const superflue = (annonce: Annonce) =>
    annonce.genre === 'message'
      ? visible && decodeURIComponent(pathname) === cheminConversation(annonce.conversation)
      : !notifications.some((n) => n.id === annonce.cle);

  const aRetirer = annonces.filter(superflue).map((annonce) => annonce.cle).join(' ');
  useEffect(() => {
    if (aRetirer) aRetirer.split(' ').forEach(retirerAnnonce);
  }, [aRetirer, retirerAnnonce]);

  return (
    <ul className="annonces" aria-live="polite" aria-label="Nouveautés">
      {annonces
        .filter((annonce) => !superflue(annonce))
        .map((annonce) => (
          <Carte key={annonce.cle} annonce={annonce} compte={visible} onFermer={() => retirerAnnonce(annonce.cle)} />
        ))}
    </ul>
  );
}

interface CarteProps {
  annonce: Annonce;
  // false : l'onglet est caché, le temps ne s'écoule pas
  compte: boolean;
  onFermer: () => void;
}

function Carte({ annonce, compte, onFermer }: CarteProps) {
  // Reste affichée tant que la souris ou le clavier est dessus.
  const [retenue, setRetenue] = useState(false);

  useEffect(() => {
    if (!compte || retenue) return;
    const minuterie = window.setTimeout(onFermer, DUREE_MS);
    return () => window.clearTimeout(minuterie);
    // onFermer change à chaque rendu : seule une nouvelle annonce relance le temps.
  }, [annonce, compte, retenue]);

  return (
    <li
      className="annonce"
      onMouseEnter={() => setRetenue(true)}
      onMouseLeave={() => setRetenue(false)}
      onFocus={() => setRetenue(true)}
      onBlur={() => setRetenue(false)}
    >
      <ul>
        {annonce.genre === 'message' ? (
          <LigneMessage conversation={annonce.conversation} auteur={annonce.message.auteur} onNaviguer={onFermer} />
        ) : (
          <NotificationLigne notification={annonce.notification} onNaviguer={onFermer} />
        )}
      </ul>
      <button type="button" className="annonce__fermer" onClick={onFermer} aria-label="Fermer">
        <X size={16} />
      </button>
    </li>
  );
}
