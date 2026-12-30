import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import * as apiAmis from '../back/amis';
import { getMessages, versMessage } from '../back/messages';
import type { MessageRecu } from '../back/messages';
import { appelerJeu } from '../back/client';
import { versJoueur } from '../back/joueurs';
import type { CarteJoueur } from '../back/joueurs';
import type { Conversation, Demande, Fil, JoueurPublic, Notification, PartieEnCours, Presence } from '../back/types';
import { ouvrirSocial } from '../connexion/partie';
import type { LienPartie } from '../connexion/partie';
import { useJoueur } from './JoueurContext';
import type { UniverseId } from './multi/universe';

// Amis, messages et invitations : partagés entre le header (compteurs), la barre latérale
// de l'accueil, le lobby (invitations) et les pages dédiées. Le serveur pousse chaque
// changement par le canal en direct : rien n'est relu à intervalle régulier.

interface Etat {
  amis: JoueurPublic[];
  demandes: Demande[];
  bloques: JoueurPublic[];
  conversations: Conversation[];
  notifications: Notification[];
  // La partie où le compte est inscrit : une seule à la fois.
  partie: PartieEnCours | null;
}

const VIDE: Etat = { amis: [], demandes: [], bloques: [], conversations: [], notifications: [], partie: null };

interface SocialContextType extends Etat {
  pret: boolean;
  messagesNonLus: number;
  notificationsNonLues: number;
  // Messages chargés, par conversation
  fils: Record<string, Fil>;
  // Renvoie le pseudo exact du joueur, ou lève une erreur affichable.
  envoyerDemande: (pseudo: string) => Promise<string>;
  accepterDemande: (id: string) => Promise<void>;
  supprimerDemande: (id: string) => Promise<void>;
  retirerAmi: (id: string) => Promise<void>;
  bloquerJoueur: (id: string) => Promise<void>;
  debloquerJoueur: (id: string) => Promise<void>;
  accepterInvitation: typeof apiAmis.accepterInvitation;
  refuserInvitation: (gameId: string) => Promise<void>;
  // Charge les derniers messages, ou ceux d'avant `avant`.
  chargerFil: (conversationId: string, avant?: number) => Promise<void>;
  // À une conversation, ou à un ami à qui on n'a encore jamais écrit.
  envoyerMessage: (vers: { conversationId: string } | { to: string }, texte: string) => Promise<void>;
  marquerConversationLue: (conversationId: string, dernierId: number) => void;
}

const SocialContext = createContext<SocialContextType | null>(null);

/* ---------- Ce que le serveur envoie ---------- */

interface ConversationRecue extends Omit<Conversation, 'nom'> {
  titre: string;
}

interface EtatRecu {
  amis: CarteJoueur[];
  recues: (CarteJoueur & { date: string })[];
  envoyees: (CarteJoueur & { date: string })[];
  bloques: CarteJoueur[];
  conversations: ConversationRecue[];
  invitations: { gameId: string; universeId: UniverseId | null; titre: string; date: string; deId: string; de: string }[];
  partie: PartieEnCours | null;
}

const versConversation = ({ titre, ...c }: ConversationRecue, monId: string): Conversation => ({
  ...c,
  nom: c.type === 'groupe' ? titre : (c.membres.find((membre) => membre.id !== monId)?.pseudo ?? 'Aventurier'),
});

function versEtat(recu: EtatRecu, monId: string): Etat {
  const versDemande = (sens: Demande['sens']) => (carte: CarteJoueur & { date: string }): Demande => ({
    id: carte.id,
    joueur: versJoueur(carte),
    sens,
    creeLe: carte.date,
  });
  const recues = recu.recues.map(versDemande('recue'));
  return {
    amis: recu.amis.map(versJoueur),
    demandes: [...recues, ...recu.envoyees.map(versDemande('envoyee'))],
    bloques: recu.bloques.map(versJoueur),
    conversations: recu.conversations.map((c) => versConversation(c, monId)),
    notifications: [
      ...recu.invitations.map((invitation): Notification => ({
        id: `partie-${invitation.gameId}`,
        type: 'invitation',
        creeLe: invitation.date,
        lue: false,
        joueur: { id: invitation.deId, pseudo: invitation.de },
        gameId: invitation.gameId,
        titrePartie: invitation.titre,
      })),
      ...recues.map((demande): Notification => ({
        id: `ami-${demande.id}`,
        type: 'demande_ami',
        creeLe: demande.creeLe,
        lue: false,
        joueur: demande.joueur,
        demandeId: demande.id,
      })),
    ].sort((a, b) => b.creeLe.localeCompare(a.creeLe)),
    partie: recu.partie,
  };
}

/** Réunit deux listes de messages sans doublon, dans l'ordre d'envoi. */
const reunir = (a: Fil['messages'], b: Fil['messages']) =>
  [...new Map([...a, ...b].map((message) => [message.id, message])).values()].sort((x, y) => x.id - y.id);

const DELAI_ENVOI_MS = 10_000;

export function SocialProvider({ children }: { children: ReactNode }) {
  const { joueur } = useJoueur();
  const joueurId = joueur?.id;
  const [etat, setEtat] = useState<Etat | null>(null);
  const [fils, setFils] = useState<Record<string, Fil>>({});
  const lienRef = useRef<LienPartie | null>(null);
  const connecteRef = useRef(false);
  // Messages envoyés dont on attend la confirmation
  const attentesRef = useRef(new Map<string, (erreur?: string) => void>());

  useEffect(() => {
    if (!joueurId) return;
    const attentes = attentesRef.current;

    const recevoirMessage = (conversation: Conversation, message: MessageRecu) => {
      setEtat((actuel) => actuel && {
        ...actuel,
        conversations: [conversation, ...actuel.conversations.filter((c) => c.id !== conversation.id)],
      });
      setFils((actuels) => {
        const fil = actuels[conversation.id] ?? { messages: [], charge: false, complet: false };
        return { ...actuels, [conversation.id]: { ...fil, messages: reunir(fil.messages, [versMessage(message)]) } };
      });
    };

    const lien = ouvrirSocial({
      surStatut: (statut) => {
        connecteRef.current = statut === 'connecte';
      },
      // Après une coupure, des messages ont pu manquer : les fils ouverts se rechargent.
      surOuverture: () => setFils({}),
      surMessage: (donnees) => {
        switch (donnees.type) {
          case 'social_state':
            setEtat(versEtat(donnees, joueurId));
            break;
          case 'presence':
            setEtat((actuel) => actuel && {
              ...actuel,
              amis: actuel.amis.map((ami) =>
                ami.id === donnees.userId ? { ...ami, presence: donnees.statut as Presence } : ami,
              ),
            });
            break;
          case 'message':
            recevoirMessage(versConversation(donnees.conversation, joueurId), donnees.message);
            break;
          case 'chat_sent':
            attentes.get(donnees.ref)?.(donnees.ok ? undefined : donnees.error);
            break;
        }
      },
    });
    lienRef.current = lien;

    return () => {
      lien.fermer();
      lienRef.current = null;
      connecteRef.current = false;
      attentes.clear();
      setEtat(null);
      setFils({});
    };
  }, [joueurId]);

  const chargerFil = useCallback(async (conversationId: string, avant?: number) => {
    const page = await getMessages(conversationId, avant);
    setFils((actuels) => {
      const fil = actuels[conversationId];
      return {
        ...actuels,
        [conversationId]: {
          messages: reunir(fil?.messages ?? [], page.messages),
          charge: true,
          complet: page.complet || Boolean(fil?.complet),
        },
      };
    });
  }, []);

  const envoyerMessage = useCallback<SocialContextType['envoyerMessage']>((vers, texte) => {
    const attentes = attentesRef.current;
    return new Promise((resoudre, rejeter) => {
      const ref = crypto.randomUUID();
      const finir = (erreur?: string) => {
        window.clearTimeout(delai);
        attentes.delete(ref);
        if (erreur) rejeter(new Error(erreur));
        else resoudre();
      };
      const delai = window.setTimeout(() => finir('Pas de réponse du serveur. Réessaie.'), DELAI_ENVOI_MS);
      attentes.set(ref, finir);
      if (!lienRef.current?.envoyer({ type: 'chat_send', ref, text: texte, ...vers })) {
        finir('Connexion perdue. Réessaie dans un instant.');
      }
    });
  }, []);

  const marquerConversationLue = useCallback((conversationId: string, dernierId: number) => {
    if (!lienRef.current?.envoyer({ type: 'chat_read', conversationId, lastId: dernierId })) return;
    setEtat((actuel) => actuel && {
      ...actuel,
      conversations: actuel.conversations.map((c) => (c.id === conversationId ? { ...c, nonLus: 0 } : c)),
    });
  }, []);

  const actions = useMemo(() => {
    // Le serveur renvoie l'état par le canal en direct ; sans canal, on va le chercher.
    const puis =
      <A extends unknown[], R>(action: (...args: A) => Promise<R>) =>
      async (...args: A): Promise<R> => {
        const resultat = await action(...args);
        if (!connecteRef.current && joueurId) setEtat(versEtat(await appelerJeu<EtatRecu>('/social'), joueurId));
        return resultat;
      };
    return {
      envoyerDemande: puis(apiAmis.envoyerDemande),
      accepterDemande: puis(apiAmis.accepterDemande),
      supprimerDemande: puis(apiAmis.supprimerDemande),
      retirerAmi: puis(apiAmis.retirerAmi),
      bloquerJoueur: puis(apiAmis.bloquerJoueur),
      debloquerJoueur: puis(apiAmis.debloquerJoueur),
      accepterInvitation: puis(apiAmis.accepterInvitation),
      refuserInvitation: puis(apiAmis.refuserInvitation),
    };
  }, [joueurId]);

  const valeur = useMemo(() => {
    const visible = etat ?? VIDE;
    return {
      ...visible,
      pret: etat !== null,
      fils,
      messagesNonLus: visible.conversations.reduce((total, c) => total + c.nonLus, 0),
      notificationsNonLues: visible.notifications.filter((n) => !n.lue).length,
      chargerFil,
      envoyerMessage,
      marquerConversationLue,
      ...actions,
    };
  }, [etat, fils, chargerFil, envoyerMessage, marquerConversationLue, actions]);

  return <SocialContext.Provider value={valeur}>{children}</SocialContext.Provider>;
}

export function useSocial() {
  const ctx = useContext(SocialContext);
  if (!ctx) throw new Error('useSocial doit être utilisé sous SocialProvider');
  return ctx;
}
