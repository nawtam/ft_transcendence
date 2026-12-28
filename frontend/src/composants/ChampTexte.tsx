import { useId, type InputHTMLAttributes } from 'react';
import '../css/ChampTexte.css';

interface ChampTexteProps extends InputHTMLAttributes<HTMLInputElement> {
  libelle: string;
  /** Classe du libellé : chaque page garde la sienne. */
  classeLibelle: string;
  aide?: string;
  erreur?: string;
}

/** Champ de formulaire relié à son libellé, à son aide et à son erreur. */
export default function ChampTexte({ libelle, classeLibelle, aide, erreur, ...champ }: ChampTexteProps) {
  const id = useId();
  const note = erreur || aide;
  return (
    <>
      <label className={classeLibelle} htmlFor={id}>{libelle}</label>
      <input id={id} aria-invalid={erreur ? true : undefined} aria-describedby={note ? `${id}-note` : undefined} {...champ} />
      {note && <span id={`${id}-note`} className={erreur ? 'champ-note champ-note--erreur' : 'champ-note'}>{note}</span>}
    </>
  );
}
