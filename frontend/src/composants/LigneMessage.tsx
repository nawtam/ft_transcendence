import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { cheminConversation } from '../back/messages';
import type { Conversation } from '../back/types';
import { tempsRelatif } from '../utils/dates';
import '../css/Notifications.css';

interface LigneMessageProps {
  conversation: Conversation;
  // Le dernier message, avec son auteur dans un groupe
  auteur?: string;
  onNaviguer?: () => void;
}

/** Une conversation qui a des messages non lus, parmi les notifications. */
export default function LigneMessage({ conversation, auteur, onNaviguer }: LigneMessageProps) {
  const { type, nom, nonLus, dernier, membres, date } = conversation;
  const qui = auteur ?? membres.find((membre) => membre.id === dernier?.auteurId)?.pseudo ?? nom;

  return (
    <li className="notification notification--non-lue">
      <span className="notification__icone">
        <Mail size={18} />
      </span>
      <Link to={cheminConversation(conversation)} className="notification__corps notification__message" onClick={onNaviguer}>
        <span className="notification__texte">
          <strong>{qui}</strong> {type === 'groupe' ? `dans « ${nom} »` : "t'a écrit"}
          {nonLus > 1 && <span className="compteur">{nonLus}</span>}
        </span>
        <span className="notification__extrait">{dernier?.texte}</span>
        <span className="notification__date">{tempsRelatif(date)}</span>
      </Link>
    </li>
  );
}
