import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useJoueur } from '../context/JoueurContext';

export default function RequireAuth({ children }: { children: ReactNode }) {
  const { moi, pret } = useJoueur();
  if (!pret) return null;
  if (!moi) return <Navigate to="/connexion" replace />;
  return children;
}
