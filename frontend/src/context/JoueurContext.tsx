import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ensureMoi, logout, type Moi } from './authSession';
import { lireApi } from '../connexion/api';

export interface PartieJouee {
  gameId: string;
  mode: string;
  secondes: number;
  date: string;
  personnageId: string | null;
  personnage: string | null;
  resultat: 'victoire' | 'defaite';
  xp: number;
  compagnons: string[];
}

export interface Profil {
  id: string;
  pseudo: string;
  avatar: string | null;
  niveau: number;
  stats: {
    parties: number;
    victoires: number;
    defaites: number;
    xp: number;
    niveau: number;
    xpNiveau: number;
    xpParNiveau: number;
    secondes: number;
  };
  historique: PartieJouee[];
  avatars: string[];
}

interface JoueurContextType {
  /** Compte connecté, ou null. */
  moi: Moi | null;
  /** Profil de jeu, chargé juste après la connexion. */
  profil: Profil | null;
  /** Vrai dès qu'on sait si quelqu'un est connecté. */
  pret: boolean;
  /** À appeler après une connexion, une inscription ou la fin d'une partie. */
  rafraichir: () => Promise<void>;
  deconnecter: () => Promise<void>;
}

const JoueurContext = createContext<JoueurContextType | null>(null);

export function JoueurProvider({ children }: { children: ReactNode }) {
  const [moi, setMoi] = useState<Moi | null>(null);
  const [profil, setProfil] = useState<Profil | null>(null);
  const [pret, setPret] = useState(false);

  const rafraichir = useCallback(async () => {
    const compte = await ensureMoi();
    // Même compte qu'avant : on garde le même objet, sinon le canal social se rouvrirait.
    setMoi((avant) => (avant && compte && avant.id === compte.id ? avant : compte));
    setPret(true);
    setProfil(compte ? await lireApi<Profil>('/me').catch(() => null) : null);
  }, []);

  useEffect(() => {
    rafraichir();
  }, [rafraichir]);

  const deconnecter = useCallback(async () => {
    await logout();
    setMoi(null);
    setProfil(null);
  }, []);

  const valeur = useMemo(
    () => ({ moi, profil, pret, rafraichir, deconnecter }),
    [moi, profil, pret, rafraichir, deconnecter],
  );
  return <JoueurContext.Provider value={valeur}>{children}</JoueurContext.Provider>;
}

export function useJoueur() {
  const ctx = useContext(JoueurContext);
  if (!ctx) throw new Error('useJoueur doit être utilisé sous JoueurProvider');
  return ctx;
}
