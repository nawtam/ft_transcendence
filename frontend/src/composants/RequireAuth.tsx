import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useJoueur } from '../context/JoueurContext';

export default function RequireAuth({ children }: { children: ReactNode }) {
  const { joueur, pret } = useJoueur();
  const { pathname, search } = useLocation();

  if (!pret) return null;
  // On retient la page demandée pour y revenir après la connexion
  if (!joueur) return <Navigate to="/connexion" replace state={{ de: pathname + search }} />;
  return children;
}
