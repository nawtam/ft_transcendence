import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { envoyerApi, lireApi } from '../connexion/api';
import { ouvrirCanalSocial, type LienPartie } from '../connexion/gamesockets';
import { useJoueur } from './JoueurContext';

export type Presence = 'en-ligne' | 'en-partie' | 'hors-ligne';

export interface Joueur {
  id: string;
  pseudo: string;
  avatar: string | null;
  niveau: number;
}
export interface Ami extends Joueur {
  statut: Presence;
  vu: string | null;
}
export interface MessageRecu {
  id: number;
  auteurId: string;
  texte: string;
  date: string;
}
export interface Conversation {
  id: string;
  type: 'prive' | 'groupe';
  titre: string | null;
  date: string;
  membres: Joueur[];
  nonLus: number;
  dernier: { auteurId: string; texte: string } | null;
}
export interface Invitation {
  gameId: string;
  date: string;
  deId: string;
  de: string;
  avatar: string | null;
  titre: string;
  mode: string;
  places: number;
}

interface EtatSocial {
  amis: Ami[];
  recues: Joueur[];
  envoyees: Joueur[];
  bloques: Joueur[];
  conversations: Conversation[];
  invitations: Invitation[];
}

export interface PartieReprise {
  gameId: string;
  titre: string;
  de: string;
}

/** Conversation ouverte à l'écran : existante, ou premier message à un ami. */
export type Cible = { conversationId: string } | { amiId: string };

const VIDE: EtatSocial = { amis: [], recues: [], envoyees: [], bloques: [], conversations: [], invitations: [] };
const ATTENTE_REPONSE_MS = 8000;

interface SocialContextType extends EtatSocial {
  connecte: boolean;
  nonLus: number;
  messages: Record<string, MessageRecu[]>;
  reprise: PartieReprise | null;
  oublierReprise: () => void;
  messagerie: { ouverte: boolean; cible: Cible | null };
  ouvrirMessagerie: (cible?: Cible | null) => void;
  fermerMessagerie: () => void;
  ecrire: (cible: Cible, texte: string) => Promise<string>;
  chargerMessages: (conversationId: string, avant?: number) => Promise<boolean>;
  marquerLu: (conversationId: string, dernierId: number) => void;
  changerAmi: (id: string, action: 'accept' | 'remove' | 'block' | 'unblock') => Promise<unknown>;
}

const SocialContext = createContext<SocialContextType | null>(null);

const fusionner = (a: MessageRecu[], b: MessageRecu[]) =>
  [...new Map([...a, ...b].map((m) => [m.id, m])).values()].sort((x, y) => x.id - y.id);

export function SocialProvider({ children }: { children: ReactNode }) {
  const { moi } = useJoueur();
  const [etat, setEtat] = useState<EtatSocial>(VIDE);
  const [connecte, setConnecte] = useState(false);
  const [messages, setMessages] = useState<Record<string, MessageRecu[]>>({});
  const [reprise, setReprise] = useState<PartieReprise | null>(null);
  const [messagerie, setMessagerie] = useState<{ ouverte: boolean; cible: Cible | null }>({ ouverte: false, cible: null });
  const lienRef = useRef<LienPartie | null>(null);
  const attentes = useRef(new Map<string, (reponse: { ok: boolean; error?: string; conversationId?: string }) => void>());

  useEffect(() => {
    if (!moi) return;
    const lien = ouvrirCanalSocial({
      surStatut: (statut) => setConnecte(statut === 'connecte'),
      surMessage: (data) => {
        if (data.type === 'social_state') {
          const { type, moi: _fiche, ...suite } = data;
          setEtat(suite);
        } else if (data.type === 'presence') {
          setEtat((e) => ({ ...e, amis: e.amis.map((a) => (a.id === data.userId ? { ...a, statut: data.statut } : a)) }));
        } else if (data.type === 'message') {
          const conversation = data.conversation as Conversation;
          setEtat((e) => ({ ...e, conversations: [conversation, ...e.conversations.filter((c) => c.id !== conversation.id)] }));
          setMessages((m) => ({ ...m, [conversation.id]: fusionner(m[conversation.id] ?? [], [data.message]) }));
        } else if (data.type === 'chat_sent') {
          attentes.current.get(data.ref)?.(data);
          attentes.current.delete(data.ref);
        } else if (data.type === 'game_resumed') {
          setReprise(data);
        }
      },
    });
    lienRef.current = lien;
    return () => {
      // Changement de compte : rien de l'ancien ne doit rester à l'écran.
      lien.fermer();
      lienRef.current = null;
      setConnecte(false);
      setEtat(VIDE);
      setMessages({});
      setReprise(null);
      setMessagerie({ ouverte: false, cible: null });
    };
  }, [moi]);

  const ecrire = useCallback(
    (cible: Cible, texte: string) =>
      new Promise<string>((resolve, reject) => {
        const ref = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
        const destination = 'amiId' in cible ? { to: cible.amiId } : cible;
        if (!lienRef.current?.envoyer({ type: 'chat_send', ...destination, text: texte, ref })) {
          reject(new Error('Connexion perdue : message non envoyé.'));
          return;
        }
        const minuterie = window.setTimeout(() => {
          attentes.current.delete(ref);
          reject(new Error('Pas de réponse du serveur. Vérifie la conversation avant de renvoyer.'));
        }, ATTENTE_REPONSE_MS);
        attentes.current.set(ref, (reponse) => {
          window.clearTimeout(minuterie);
          if (reponse.ok && reponse.conversationId) resolve(reponse.conversationId);
          else reject(new Error(reponse.error || 'Message refusé.'));
        });
      }),
    [],
  );

  /** Page de messages plus anciens. Renvoie false quand il n'y en a plus. */
  const chargerMessages = useCallback(async (conversationId: string, avant?: number) => {
    const { messages: page } = await lireApi<{ messages: MessageRecu[] }>(
      `/conversations/${conversationId}/messages${avant ? `?before=${avant}` : ''}`,
    );
    setMessages((m) => ({ ...m, [conversationId]: fusionner(page, m[conversationId] ?? []) }));
    return page.length > 0;
  }, []);

  const marquerLu = useCallback((conversationId: string, dernierId: number) => {
    lienRef.current?.envoyer({ type: 'chat_read', conversationId, lastId: dernierId });
    setEtat((e) => ({ ...e, conversations: e.conversations.map((c) => (c.id === conversationId ? { ...c, nonLus: 0 } : c)) }));
  }, []);

  const changerAmi = useCallback<SocialContextType['changerAmi']>((id, action) => envoyerApi(`/friends/${id}/${action}`), []);
  const ouvrirMessagerie = useCallback((cible: Cible | null = null) => setMessagerie({ ouverte: true, cible }), []);
  const fermerMessagerie = useCallback(() => setMessagerie({ ouverte: false, cible: null }), []);
  const oublierReprise = useCallback(() => setReprise(null), []);

  const valeur = useMemo(
    () => ({
      ...etat,
      connecte,
      nonLus: etat.conversations.reduce((total, c) => total + c.nonLus, 0),
      messages, reprise, oublierReprise, messagerie, ouvrirMessagerie, fermerMessagerie,
      ecrire, chargerMessages, marquerLu, changerAmi,
    }),
    [etat, connecte, messages, reprise, oublierReprise, messagerie, ouvrirMessagerie, fermerMessagerie, ecrire, chargerMessages, marquerLu, changerAmi],
  );
  return <SocialContext.Provider value={valeur}>{children}</SocialContext.Provider>;
}

export function useSocial() {
  const ctx = useContext(SocialContext);
  if (!ctx) throw new Error('useSocial doit être utilisé sous SocialProvider');
  return ctx;
}
