import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import * as apiAmis from '../back/amis';
import * as apiMessages from '../back/messages';
import * as apiNotifications from '../back/notifications';
import type { Conversation, Demande, JoueurPublic, Notification, PartieEnCours } from '../back/types';
import { ouvrirSocial } from '../connexion/partie';
import { useJoueur } from './JoueurContext';

// Amis, messages et notifications : partagés entre le header (compteurs), la
// barre latérale de l'accueil, le lobby (invitations) et les pages dédiées.
interface SocialContextType {
  pret: boolean;
  amis: JoueurPublic[];
  demandes: Demande[];
  bloques: JoueurPublic[];
  conversations: Conversation[];
  notifications: Notification[];
  messagesNonLus: number;
  notificationsNonLues: number;
  // La partie où le compte est inscrit : une seule à la fois.
  partie: PartieEnCours | null;
  // Renvoie le pseudo exact du joueur, ou lève une erreur affichable.
  envoyerDemande: (pseudo: string) => Promise<string>;
  accepterDemande: (id: string) => Promise<void>;
  supprimerDemande: (id: string) => Promise<void>;
  retirerAmi: (id: string) => Promise<void>;
  bloquerJoueur: (id: string) => Promise<void>;
  debloquerJoueur: (id: string) => Promise<void>;
  envoyerMessage: (pseudo: string, texte: string) => Promise<void>;
  marquerConversationLue: (pseudo: string) => Promise<void>;
  marquerNotificationLue: (id: string) => Promise<void>;
  marquerToutesLues: () => Promise<void>;
}

const SocialContext = createContext<SocialContextType | null>(null);

export function SocialProvider({ children }: { children: ReactNode }) {
  const { joueur } = useJoueur();
  const joueurId = joueur?.id;
  const [pret, setPret] = useState(false);
  const [amis, setAmis] = useState<JoueurPublic[]>([]);
  const [demandes, setDemandes] = useState<Demande[]>([]);
  const [bloques, setBloques] = useState<JoueurPublic[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [partie, setPartie] = useState<PartieEnCours | null>(null);

  const chargerRelations = useCallback(async () => {
    const [a, d, b] = await Promise.all([apiAmis.getAmis(), apiAmis.getDemandes(), apiAmis.getBloques()]);
    setAmis(a);
    setDemandes(d);
    setBloques(b);
  }, []);

  const chargerConversations = useCallback(async () => {
    setConversations(await apiMessages.getConversations());
  }, []);

  const chargerNotifications = useCallback(async () => {
    setNotifications(await apiNotifications.getNotifications());
  }, []);


  useEffect(() => {
    if (!joueurId) {
      setPret(false);
      setAmis([]);
      setDemandes([]);
      setBloques([]);
      setConversations([]);
      setNotifications([]);
      return;
    }
    Promise.all([chargerRelations(), chargerConversations(), chargerNotifications()])
      .catch((err) => console.error('Chargement social impossible', err))
      .finally(() => setPret(true));
  }, [joueurId, chargerRelations, chargerConversations, chargerNotifications]);

  useEffect(() => {
    if (!joueurId) return;
    const lien = ouvrirSocial({
      surMessage: (donnees) => {
        if (donnees.type === 'social_state') setPartie(donnees.partie ?? null);
      },
    });
    return () => {
      lien.fermer();
      setPartie(null);
    };
  }, [joueurId]);

  const actions = useMemo(() => {
    // Fait l'action, puis relit ce qu'elle a pu changer.
    const puis =
      <A extends unknown[], R>(action: (...args: A) => Promise<R>, relire: () => Promise<void>) =>
      async (...args: A): Promise<R> => {
        const resultat = await action(...args);
        await relire();
        return resultat;
      };
    return {
      envoyerDemande: puis(apiAmis.envoyerDemande, chargerRelations),
      accepterDemande: puis(apiAmis.accepterDemande, chargerRelations),
      supprimerDemande: puis(apiAmis.supprimerDemande, chargerRelations),
      retirerAmi: puis(apiAmis.retirerAmi, chargerRelations),
      bloquerJoueur: puis(apiAmis.bloquerJoueur, chargerRelations),
      debloquerJoueur: puis(apiAmis.debloquerJoueur, chargerRelations),
      envoyerMessage: puis(apiMessages.envoyerMessagePrive, chargerConversations),
      marquerConversationLue: puis(apiMessages.marquerConversationLue, chargerConversations),
      marquerNotificationLue: puis(apiNotifications.marquerNotificationLue, chargerNotifications),
      marquerToutesLues: puis(apiNotifications.marquerToutesLues, chargerNotifications),
    };
  }, [chargerRelations, chargerConversations, chargerNotifications]);

  const valeur = useMemo(
    () => ({
      pret,
      amis,
      demandes,
      bloques,
      conversations,
      notifications,
      messagesNonLus: conversations.reduce((total, c) => total + c.nonLus, 0),
      notificationsNonLues: notifications.filter((n) => !n.lue).length,
      partie,
      ...actions,
    }),
    [pret, amis, demandes, bloques, conversations, notifications, partie, actions],
  );

  return <SocialContext.Provider value={valeur}>{children}</SocialContext.Provider>;
}

export function useSocial() {
  const ctx = useContext(SocialContext);
  if (!ctx) throw new Error('useSocial doit être utilisé sous SocialProvider');
  return ctx;
}
