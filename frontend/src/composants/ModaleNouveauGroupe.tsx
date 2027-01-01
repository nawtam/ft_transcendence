import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { creerGroupe } from '../back/messages';
import { useSocial } from '../context/SocialContext';
import Avatar from './Avatar';
import Modale from './Modale';

interface ModaleNouveauGroupeProps {
  onFermer: () => void;
  onCree: (groupeId: string) => void;
}

// Mêmes limites que le service game (social/service.js)
const NOM_MAX = 40;
const INVITES_MAX = 11;

export default function ModaleNouveauGroupe({ onFermer, onCree }: ModaleNouveauGroupeProps) {
  const { amis } = useSocial();
  const [nom, setNom] = useState('');
  const [choisis, setChoisis] = useState<string[]>([]);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState('');

  const basculer = (id: string) =>
    setChoisis((actuels) => (actuels.includes(id) ? actuels.filter((x) => x !== id) : [...actuels, id]));

  const creer = async (event: FormEvent) => {
    event.preventDefault();
    setErreur('');
    setEnCours(true);
    try {
      onCree(await creerGroupe(nom.trim(), choisis));
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Création impossible.');
      setEnCours(false);
    }
  };

  return (
    <Modale titre="Nouveau groupe" onFermer={onFermer}>
      {amis.length === 0 ? (
        <p className="modale__texte">
          Un groupe se crée avec tes amis. <Link to="/amis#ajouter" className="cg-link">Ajoute quelqu'un</Link> pour commencer.
        </p>
      ) : (
        <form onSubmit={creer}>
          <div className="modale__champ">
            <label htmlFor="nom-groupe">Nom du groupe</label>
            <input
              id="nom-groupe"
              type="text"
              autoComplete="off"
              maxLength={NOM_MAX}
              value={nom}
              onChange={(event) => setNom(event.target.value)}
            />
          </div>
          <fieldset className="choix-membres">
            <legend className="modale__label">Avec qui ?</legend>
            {amis.map((ami) => (
              <label key={ami.id} className="choix-membres__ami">
                <Avatar pseudo={ami.pseudo} image={ami.avatar} taille={34} presence={ami.presence} />
                <span className="choix-membres__pseudo">{ami.pseudo}</span>
                <input
                  type="checkbox"
                  checked={choisis.includes(ami.id)}
                  disabled={!choisis.includes(ami.id) && choisis.length >= INVITES_MAX}
                  onChange={() => basculer(ami.id)}
                />
              </label>
            ))}
          </fieldset>
          {erreur && <p className="modale__erreur">{erreur}</p>}
          <button type="submit" className="modale__valider" disabled={!nom.trim() || choisis.length === 0 || enCours}>
            {enCours ? 'Création…' : 'Créer le groupe'}
          </button>
        </form>
      )}
    </Modale>
  );
}
