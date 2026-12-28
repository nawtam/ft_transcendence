import { useEffect, useState } from 'react';
import { envoyerApi, lireApi, messageErreur } from '../connexion/api';
import { useSocial, type Joueur } from '../context/SocialContext';
import Avatar from './Avatar';
import Modale from './Modale';

const DELAI_FRAPPE_MS = 350;

export default function ModaleAjouterAmi({ onFermer }: { onFermer: () => void }) {
  const { amis, envoyees, recues } = useSocial();
  const [pseudo, setPseudo] = useState('');
  const [trouves, setTrouves] = useState<Joueur[] | null>(null);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    const recherche = pseudo.trim();
    setErreur('');
    if (recherche.length < 2) {
      setTrouves(null);
      return;
    }
    let annule = false;
    const minuterie = window.setTimeout(() => {
      lireApi<{ joueurs: Joueur[] }>(`/players?q=${encodeURIComponent(recherche)}`)
        .then(({ joueurs }) => !annule && setTrouves(joueurs))
        .catch((err) => !annule && setErreur(messageErreur(err)));
    }, DELAI_FRAPPE_MS);
    return () => {
      annule = true;
      window.clearTimeout(minuterie);
    };
  }, [pseudo]);

  const demander = async (joueur: Joueur) => {
    setErreur('');
    try {
      await envoyerApi('/friends', { userId: joueur.id });
    } catch (err) {
      setErreur(messageErreur(err));
    }
  };

  const etatDe = (id: string) =>
    amis.some((a) => a.id === id) ? 'Déjà ami' : envoyees.some((a) => a.id === id) ? 'Demande envoyée' : null;

  return (
    <Modale titre="Ajouter un compagnon" onFermer={onFermer}>
      <div className="modale__champ">
        <label htmlFor="recherche-joueur">Pseudo</label>
        <input
          id="recherche-joueur"
          type="text"
          autoComplete="off"
          maxLength={30}
          value={pseudo}
          onChange={(event) => setPseudo(event.target.value)}
          placeholder="Au moins deux lettres…"
        />
      </div>
      {erreur && <p className="modale__erreur" role="alert">{erreur}</p>}
      <ul className="liste-joueurs">
        {trouves?.map((joueur) => (
          <li key={joueur.id}>
            <Avatar pseudo={joueur.pseudo} embleme={joueur.avatar} taille={32} />
            <span className="liste-joueurs__nom">
              {joueur.pseudo} <small>Nv.{joueur.niveau}</small>
            </span>
            {etatDe(joueur.id) ? (
              <em>{etatDe(joueur.id)}</em>
            ) : (
              <button type="button" onClick={() => demander(joueur)}>
                {recues.some((r) => r.id === joueur.id) ? 'Accepter' : 'Ajouter'}
              </button>
            )}
          </li>
        ))}
        {trouves?.length === 0 && (
          <li className="liste-joueurs__vide">Aucun joueur de ce nom. Il doit s’être connecté au moins une fois au jeu.</li>
        )}
      </ul>
    </Modale>
  );
}
