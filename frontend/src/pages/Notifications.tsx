import NotificationLigne from '../composants/NotificationLigne';
import { useSocial } from '../context/SocialContext';
import { joursEcoules } from '../utils/dates';
import { useTitrePage } from '../utils/useTitrePage';
import '../css/Notifications.css';

export default function Notifications() {
  useTitrePage('Notifications');
  const { pret, notifications, notificationsNonLues, marquerToutesLues } = useSocial();

  const groupes = [
    { titre: "Aujourd'hui", liste: notifications.filter((n) => joursEcoules(n.creeLe) === 0) },
    { titre: 'Plus tôt', liste: notifications.filter((n) => joursEcoules(n.creeLe) > 0) },
  ].filter((groupe) => groupe.liste.length > 0);

  return (
    <main className="page-contenu page-notifications">
      <div className="entete-page">
        <h1 className="entete-page__titre">Notifications</h1>
        {notificationsNonLues > 0 && (
          <button type="button" className="bouton" onClick={() => marquerToutesLues()}>
            Tout marquer comme lu
          </button>
        )}
      </div>

      {groupes.map((groupe) => (
        <section key={groupe.titre} className="page-notifications__groupe">
          <h2 className="panneau__titre">{groupe.titre}</h2>
          <ul className="panneau page-notifications__liste">
            {groupe.liste.map((notification) => (
              <NotificationLigne key={notification.id} notification={notification} />
            ))}
          </ul>
        </section>
      ))}

      {pret && notifications.length === 0 && (
        <p className="panneau etat-vide">
          Aucune notification. Les invitations et les demandes d'ami arriveront ici.
        </p>
      )}
    </main>
  );
}
