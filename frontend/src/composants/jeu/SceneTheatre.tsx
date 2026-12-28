import { useId } from 'react';
import type { ReactNode } from 'react';
import { decors } from './decors';

interface SceneTheatreProps {
  lieuId: string;
  lieuNom: string;
  description?: string;
  /** Les figurines posées sur le devant de la scène. */
  children: ReactNode;
}

const LIEUX_DE_TEST: Record<string, string> = { donjon_test: 'donjon' };

/** Le décor en papier découpé d'un lieu, seul. */
export function DecorLieu({ lieuId, className }: { lieuId: string; className?: string }) {
  const ciel = useId();
  const decor = decors[LIEUX_DE_TEST[lieuId] ?? lieuId] ?? decors.donjon;

  return (
    <svg className={className} viewBox="0 0 1200 520" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id={ciel} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={decor.ciel[0]} />
          <stop offset="1" stopColor={decor.ciel[1]} />
        </linearGradient>
      </defs>
      <rect x="-600" y="-600" width="2400" height="1200" fill={`url(#${ciel})`} />
      {decor.couches.map((couche, i) => (
        <g key={i} className="theatre__couche">{couche}</g>
      ))}
    </svg>
  );
}

export default function SceneTheatre({ lieuId, lieuNom, description, children }: SceneTheatreProps) {
  return (
    <section className="theatre" aria-label={`Scène : ${lieuNom}`}>
      <DecorLieu key={lieuId} lieuId={lieuId} className="theatre__decor" />

      <div className="theatre__figurines">{children}</div>

      {/* Cadre du castelet : rideaux et lambrequin */}
      <svg className="theatre__rideau theatre__rideau--gauche" viewBox="0 0 100 400" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 0 H92 Q70 130 34 210 Q20 240 26 270 Q14 340 18 400 H0 Z" />
        <path d="M18 0 H34 Q26 130 10 220 V0 Z M52 0 H70 Q52 120 22 200 Q44 110 52 0 Z" />
      </svg>
      <svg className="theatre__rideau theatre__rideau--droite" viewBox="0 0 100 400" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 0 H92 Q70 130 34 210 Q20 240 26 270 Q14 340 18 400 H0 Z" />
        <path d="M18 0 H34 Q26 130 10 220 V0 Z M52 0 H70 Q52 120 22 200 Q44 110 52 0 Z" />
      </svg>
      <svg className="theatre__lambrequin" viewBox="0 0 1200 60" preserveAspectRatio="none" aria-hidden="true">
        <path d={`M0 0 H1200 V26 ${Array.from({ length: 12 }, (_, i) => `q-50 44 -100 0`).join(' ')} Z`} />
      </svg>

      <header className="theatre__cartouche" title={description || undefined}>
        <h2>{lieuNom}</h2>
      </header>
    </section>
  );
}
