import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import '../css/multi/Modale.css';

interface ModaleProps {
  titre: string;
  onFermer: () => void;
  children: ReactNode;
  /** Pour les fiches et les journaux, plus longs qu'un formulaire. */
  large?: boolean;
}

export default function Modale({ titre, onFermer, children, large = false }: ModaleProps) {
  const boiteRef = useRef<HTMLDivElement | null>(null);
  const fermerRef = useRef(onFermer);
  fermerRef.current = onFermer;

  useEffect(() => {
    const avant = document.activeElement as HTMLElement | null;
    boiteRef.current?.focus();
    const surTouche = (event: KeyboardEvent) => {
      if (event.key === 'Escape') fermerRef.current();
    };
    window.addEventListener('keydown', surTouche);
    return () => {
      window.removeEventListener('keydown', surTouche);
      avant?.focus?.();
    };
  }, []);

  return (
    <div className="modale__fond" onClick={onFermer}>
      <div
        ref={boiteRef}
        className={large ? 'modale__boite modale__boite--large' : 'modale__boite'}
        role="dialog"
        aria-modal="true"
        aria-label={titre}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modale__entete">
          <h2 className="modale__titre">{titre}</h2>
          <button type="button" className="modale__fermer" onClick={onFermer} aria-label="Fermer">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
