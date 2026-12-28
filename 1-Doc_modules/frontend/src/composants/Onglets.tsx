import type { ReactNode } from 'react';

interface Onglet<T extends string> {
  valeur: T;
  label: ReactNode;
}

interface OngletsProps<T extends string> {
  label: string;
  onglets: Onglet<T>[];
  actif: T;
  onChanger: (valeur: T) => void;
}

export default function Onglets<T extends string>({ label, onglets, actif, onChanger }: OngletsProps<T>) {
  return (
    <div className="onglets" role="tablist" aria-label={label}>
      {onglets.map((onglet) => (
        <button
          key={onglet.valeur}
          type="button"
          role="tab"
          aria-selected={onglet.valeur === actif}
          className={`onglets__onglet ${onglet.valeur === actif ? 'onglets__onglet--actif' : ''}`}
          onClick={() => onChanger(onglet.valeur)}
        >
          {onglet.label}
        </button>
      ))}
    </div>
  );
}
