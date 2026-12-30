import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Medal, Swords, UserCheck, UserPlus, Users } from 'lucide-react';
import type { Notification } from '../back/types';
import { cheminPartie } from '../context/multi/games';
import { useSocial } from '../context/SocialContext';
import { tempsRelatif } from '../utils/dates';
import '../css/Notifications.css';

const ICONES = {
  demande_ami: UserPlus,
  ami_accepte: UserCheck,
  invitation: Swords,
  groupe: Users,
  succes: Medal,
};

interface NotificationLigneProps {
  notification: Notification;
  // Arrivée depuis la dernière fois que la liste a été ouverte
  nouvelle?: boolean;
  // Prévient le menu du header qu'on quitte la page
  onNaviguer?: () => void;
}

export default function NotificationLigne({ notification, nouvelle = false, onNaviguer }: NotificationLigneProps) {
  const navigate = useNavigate();
  const { demandes, accepterDemande, supprimerDemande, accepterInvitation, refuserInvitation } = useSocial();
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);
  const Icone = ICONES[notification.type];

  const agir = async (action: () => Promise<void>) => {
    setErreur('');
    setEnCours(true);
    try {
      await action();
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Action impossible.');
    } finally {
      setEnCours(false);
    }
  };

  const lienProfil = (pseudo: string) => (
    <Link to={`/profil/${pseudo}`} onClick={onNaviguer}>
      {pseudo}
    </Link>
  );

  let texte: ReactNode;
  let actions: ReactNode = null;

  switch (notification.type) {
    case 'demande_ami': {
      texte = <>{lienProfil(notification.joueur.pseudo)} veut devenir ton ami.</>;
      const enAttente = demandes.some((d) => d.id === notification.demandeId);
      actions = enAttente && (
        <>
          <button
            type="button"
            className="bouton"
            disabled={enCours}
            onClick={() => agir(() => accepterDemande(notification.demandeId))}
          >
            Accepter
          </button>
          <button
            type="button"
            className="bouton bouton--danger"
            disabled={enCours}
            onClick={() => agir(() => supprimerDemande(notification.demandeId))}
          >
            Refuser
          </button>
        </>
      );
      break;
    }
    case 'ami_accepte':
      texte = <>{lienProfil(notification.joueur.pseudo)} a accepté ta demande d'ami.</>;
      break;
    case 'groupe':
      texte = (
        <>
          {lienProfil(notification.joueur.pseudo)} t'a ajouté au groupe{' '}
          <Link to={`/messages/groupe/${notification.groupeId}`} onClick={onNaviguer}>
            « {notification.nom} »
          </Link>
          .
        </>
      );
      break;
    case 'invitation':
      texte = (
        <>
          {lienProfil(notification.joueur.pseudo)} t'invite dans « {notification.titrePartie} ».
        </>
      );
      actions = (
        <>
          <button
            type="button"
            className="bouton"
            disabled={enCours}
            onClick={() =>
              agir(async () => {
                const partie = await accepterInvitation(notification.gameId);
                onNaviguer?.();
                navigate(cheminPartie(partie));
              })
            }
          >
            Rejoindre
          </button>
          <button
            type="button"
            className="bouton bouton--danger"
            disabled={enCours}
            onClick={() => agir(() => refuserInvitation(notification.gameId))}
          >
            Refuser
          </button>
        </>
      );
      break;
    case 'succes':
      texte = (
        <>
          Succès débloqué : <strong>{notification.succesNom}</strong>.
          {notification.titreDebloque && (
            <>
              {' '}
              Nouveau titre disponible :{' '}
              <Link to="/parametres" onClick={onNaviguer}>
                {notification.titreDebloque}
              </Link>
              .
            </>
          )}
        </>
      );
      break;
  }

  return (
    <li className={`notification ${nouvelle ? 'notification--non-lue' : ''}`}>
      <span className={`notification__icone notification__icone--${notification.type}`}>
        <Icone size={18} />
      </span>
      <div className="notification__corps">
        <p className="notification__texte">{texte}</p>
        <p className="notification__date">
          {nouvelle && <span className="notification__point">Nouvelle</span>}
          {tempsRelatif(notification.creeLe)}
        </p>
        {actions && <div className="notification__actions">{actions}</div>}
        {erreur && <p className="message-erreur">{erreur}</p>}
      </div>
    </li>
  );
}
