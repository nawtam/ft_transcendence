import { useState } from 'react';
import { Link } from 'react-router-dom';
import Modale from '../Modale';

interface FenetreSauvegarderProps {
  nomPropose: string;
  /** Réponse du serveur à la dernière demande, ou null. */
  resultat: { ok: boolean; error?: string } | null;
  estHote: boolean;
  onSauvegarder: (nom: string) => void;
  onFermer: () => void;
}

export default function FenetreSauvegarder({ nomPropose, resultat, estHote, onSauvegarder, onFermer }: FenetreSauvegarderProps) {
  const [nom, setNom] = useState(nomPropose);
  return (
    <Modale titre="Sauvegarder" onFermer={onFermer}>
      <p className="modale__texte">
        La partie se sauvegarde toute seule à chaque tour.{' '}
        {estHote
          ? 'Tu peux aussi garder ce moment précis pour y revenir plus tard.'
          : 'Seul l’hôte peut garder un moment précis : en équipe, les sauvegardes lui appartiennent.'}
      </p>
      {estHote && !resultat?.ok && (
        <form onSubmit={(event) => { event.preventDefault(); onSauvegarder(nom.trim()); }}>
          <div className="modale__champ">
            <label htmlFor="nom-de-sauvegarde">Nom de la sauvegarde</label>
            <input id="nom-de-sauvegarde" type="text" maxLength={60} value={nom} onChange={(event) => setNom(event.target.value)} />
          </div>
          {resultat?.error && <p className="modale__erreur" role="alert">{resultat.error}</p>}
          <button type="submit" className="modale__valider" disabled={!nom.trim()}>Sauvegarder</button>
        </form>
      )}
      {resultat?.ok && <p className="modale__texte" role="status">C’est noté. Tu retrouveras cette sauvegarde dans « Sauvegardes ».</p>}
      <p className="fenetre-sauver__quitter"><Link to="/">Quitter la partie et revenir à l’accueil</Link></p>
    </Modale>
  );
}
