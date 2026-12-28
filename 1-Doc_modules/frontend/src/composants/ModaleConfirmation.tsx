import { useState } from 'react';
import type { ReactNode } from 'react';
import Modale from './Modale';

interface ModaleConfirmationProps {
  titre: string;
  action: string;
  onConfirmer: () => Promise<void>;
  onFermer: () => void;
  children: ReactNode;
}

export default function ModaleConfirmation({
  titre,
  action,
  onConfirmer,
  onFermer,
  children,
}: ModaleConfirmationProps) {
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState('');

  const confirmer = async () => {
    setEnCours(true);
    setErreur('');
    try {
      await onConfirmer();
      onFermer();
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Action impossible.');
      setEnCours(false);
    }
  };

  return (
    <Modale titre={titre} onFermer={onFermer}>
      <p className="modale__texte">{children}</p>
      {erreur && <p className="modale__erreur">{erreur}</p>}
      <div className="modale__actions">
        <button type="button" className="bouton" onClick={onFermer}>
          Annuler
        </button>
        <button type="button" className="bouton bouton--danger" onClick={confirmer} disabled={enCours}>
          {action}
        </button>
      </div>
    </Modale>
  );
}
