import { useEffect, useState } from 'react';
import { lireApi, messageErreur } from '../connexion/api';
import type { Profil } from '../context/JoueurContext';
import { modeLabels, type GameMode } from '../context/multi/games';
import type { Joueur } from '../context/SocialContext';
import Avatar from './Avatar';
import { rang } from './EnteteProfil';
import { duree } from './ListeSauvegardes';
import Modale from './Modale';
import '../css/ModaleProfil.css';

/** Le profil d'un ami : niveau, palmarès et dernières parties. */
export default function ModaleProfil({ ami, onFermer }: { ami: Joueur; onFermer: () => void }) {
  const [profil, setProfil] = useState<Omit<Profil, 'avatars'> | null>(null);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    let annule = false;
    lireApi<Omit<Profil, 'avatars'>>(`/players/${encodeURIComponent(ami.id)}/profile`)
      .then((lu) => !annule && setProfil(lu))
      .catch((err) => !annule && setErreur(messageErreur(err)));
    return () => {
      annule = true;
    };
  }, [ami.id]);

  return (
    <Modale titre={ami.pseudo} onFermer={onFermer}>
      {erreur && <p className="modale__erreur" role="alert">{erreur}</p>}
      {profil && (
        <div className="profil-ami">
          <div className="profil-ami__tete">
            <Avatar pseudo={profil.pseudo} embleme={profil.avatar} taille={64} />
            <p>
              <strong>{rang(profil.stats.niveau)}</strong>
              <span>Niveau {profil.stats.niveau} · {profil.stats.xp} XP</span>
            </p>
          </div>
          <dl className="profil-ami__bilan">
            <div><dt>Victoires</dt><dd>{profil.stats.victoires}</dd></div>
            <div><dt>Défaites</dt><dd>{profil.stats.defaites}</dd></div>
            <div><dt>De jeu</dt><dd>{duree(profil.stats.secondes)}</dd></div>
          </dl>
          <h3>Dernières parties</h3>
          {profil.historique.length === 0 && <p className="modale__texte">Aucune partie terminée pour l’instant.</p>}
          <ul>
            {profil.historique.map((p) => (
              <li key={p.gameId}>
                <span>{p.personnage ?? 'Aventurier'} <small>{modeLabels[p.mode as GameMode] ?? 'Solo'} · {new Date(p.date).toLocaleDateString('fr-FR')}</small></span>
                <span>{p.resultat === 'victoire' ? 'Victoire' : 'Défaite'}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modale>
  );
}
