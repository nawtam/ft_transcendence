import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import '../css/multi/Modale.css';

interface ModaleProps {
  titre: string;
  onFermer: () => void;
  children: ReactNode;
}

export default function Modale({ titre, onFermer, children }: ModaleProps) {
  const idTitre = useId();
  const boiteRef = useRef<HTMLDivElement>(null);
  const fermerRef = useRef(onFermer);
  fermerRef.current = onFermer;


  useEffect(() => {
    const precedent = document.activeElement as HTMLElement | null;
    boiteRef.current?.focus();
    const surTouche = (event: KeyboardEvent) => {
      if (event.key === 'Escape') fermerRef.current();
    };
    document.addEventListener('keydown', surTouche);
    return () => {
      document.removeEventListener('keydown', surTouche);
      precedent?.focus();
    };
  }, []);

  return (
    <div className="modale__fond" onClick={onFermer}>
      <div
        ref={boiteRef}
        className="modale__boite"
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitre}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modale__entete">
          <h2 id={idTitre} className="modale__titre">
            {titre}
          </h2>
          <button type="button" className="modale__fermer" onClick={onFermer} aria-label="Fermer">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
