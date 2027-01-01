import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { fetchCurrentUser, logout, refreshSession } from './authSession';
import { choisirTitre, getMonTitre } from '../back/compte';

export interface Joueur {
  id: string;
  pseudo: string;
  titre: string;
  email: string;
  inscritLe: string | null;
}

interface JoueurContextType {
  // null = visiteur non connecté
  joueur: Joueur | null;
  // false tant que la session n'a pas été vérifiée une première fois
  pret: boolean;
  recharger: () => Promise<void>;
  deconnecter: () => Promise<void>;
  changerTitre: (titreId: string) => Promise<void>;
}

const JoueurContext = createContext<JoueurContextType | null>(null);

// Le jeton d'accès dure 15 min : on le renouvelle avant qu'il n'expire.
const INTERVALLE_RENOUVELLEMENT = 10 * 60_000;

export function JoueurProvider({ children }: { children: ReactNode }) {
  const [joueur, setJoueur] = useState<Joueur | null>(null);
  const [pret, setPret] = useState(false);

  const recharger = useCallback(async () => {
    const moi = await fetchCurrentUser();
    const titre = moi ? await getMonTitre().catch(() => 'Aventurier') : '';
    setJoueur(
      moi && { id: moi.id, pseudo: moi.username, titre, email: moi.email, inscritLe: moi.createdAt },
    );
    setPret(true);
  }, []);

  useEffect(() => {
    recharger();
  }, [recharger]);

  const connecte = joueur !== null;
  useEffect(() => {
    if (!connecte) return;
    const minuteur = setInterval(refreshSession, INTERVALLE_RENOUVELLEMENT);
    return () => clearInterval(minuteur);
  }, [connecte]);

  const deconnecter = useCallback(async () => {
    await logout().catch(() => undefined);
    setJoueur(null);
  }, []);

  const changerTitre = useCallback(async (titreId: string) => {
    const titre = await choisirTitre(titreId);
    setJoueur((actuel) => actuel && { ...actuel, titre });
  }, []);

  const valeur = useMemo(
    () => ({ joueur, pret, recharger, deconnecter, changerTitre }),
    [joueur, pret, recharger, deconnecter, changerTitre],
  );

  return <JoueurContext.Provider value={valeur}>{children}</JoueurContext.Provider>;
}

export function useJoueur() {
  const ctx = useContext(JoueurContext);
  if (!ctx) throw new Error('useJoueur doit être utilisé sous JoueurProvider');
  return ctx;
}

// À utiliser dans les pages protégées par RequireAuth, où le joueur existe toujours.
export function useJoueurConnecte(): Joueur {
  const { joueur } = useJoueur();
  if (!joueur) throw new Error('useJoueurConnecte doit être utilisé sous RequireAuth');
  return joueur;
}
