import LigneMessage from '../composants/LigneMessage';
import NotificationLigne from '../composants/NotificationLigne';
import { useSocial } from '../context/SocialContext';
import { joursEcoules } from '../utils/dates';
import { useNouvelles } from '../utils/useNouvelles';
import { useTitrePage } from '../utils/useTitrePage';
import '../css/Notifications.css';

export default function Notifications() {
  useTitrePage('Notifications');
  const { pret, conversations, notifications } = useSocial();
  const nouvelles = useNouvelles(true);
  const aLire = conversations.filter((c) => c.nonLus > 0);

  const groupes = [
    { titre: "Aujourd'hui", liste: notifications.filter((n) => joursEcoules(n.creeLe) === 0) },
    { titre: 'Plus tôt', liste: notifications.filter((n) => joursEcoules(n.creeLe) > 0) },
  ].filter((groupe) => groupe.liste.length > 0);

  return (
    <main className="page-contenu page-notifications">
      <div className="entete-page">
        <h1 className="entete-page__titre">Notifications</h1>
      </div>

      {aLire.length > 0 && (
        <section className="page-notifications__groupe">
          <h2 className="panneau__titre">Messages non lus</h2>
          <ul className="panneau page-notifications__liste">
            {aLire.map((conversation) => (
              <LigneMessage key={conversation.id} conversation={conversation} />
            ))}
          </ul>
        </section>
      )}

      {groupes.map((groupe) => (
        <section key={groupe.titre} className="page-notifications__groupe">
          <h2 className="panneau__titre">{groupe.titre}</h2>
          <ul className="panneau page-notifications__liste">
            {groupe.liste.map((notification) => (
              <NotificationLigne
                key={notification.id}
                notification={notification}
                nouvelle={nouvelles.has(notification.id)}
              />
            ))}
          </ul>
        </section>
      ))}

      {pret && notifications.length + aLire.length === 0 && (
        <p className="panneau etat-vide">
          Aucune notification. Les messages, les invitations et les demandes d'ami arriveront ici.
        </p>
      )}
    </main>
  );
}
