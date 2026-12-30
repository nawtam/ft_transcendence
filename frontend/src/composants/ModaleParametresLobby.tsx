import { useState } from 'react';
import { Globe, LockKeyhole, UserX } from 'lucide-react';
import { visibilites } from '../context/multi/games';
import type { GameVisibility } from '../context/multi/games';
import type { LobbyPlayer } from '../context/multi/lobbyContext';
import Avatar from './Avatar';
import Modale from './Modale';

interface ModaleParametresLobbyProps {
  visibilite: GameVisibility;
  // Les joueurs que l'hôte peut exclure : tous sauf lui
  invites: LobbyPlayer[];
  onVisibilite: (visibilite: GameVisibility) => void;
  onExclure: (joueurId: string) => void;
  onFermer: () => void;
}

/** Réglages réservés à l'hôte ; le serveur les vérifie aussi. */
export default function ModaleParametresLobby({
  visibilite,
  invites,
  onVisibilite,
  onExclure,
  onFermer,
}: ModaleParametresLobbyProps) {
  // Le joueur dont on attend la confirmation
  const [aExclure, setAExclure] = useState<string | null>(null);

  return (
    <Modale titre="Paramètres du lobby" onFermer={onFermer}>
      <div className="modale__champ">
        <span className="modale__label">Qui peut entrer ?</span>
        <div className="modale__visibilite" role="group" aria-label="Visibilité du lobby">
          {(Object.keys(visibilites) as GameVisibility[]).map((choix) => (
            <button
              key={choix}
              type="button"
              className={visibilite === choix ? 'actif' : ''}
              aria-pressed={visibilite === choix}
              onClick={() => visibilite !== choix && onVisibilite(choix)}
            >
              {choix === 'public' ? <Globe size={15} /> : <LockKeyhole size={15} />}
              {visibilites[choix].nom}
            </button>
          ))}
        </div>
        <p className="modale__aide">{visibilites[visibilite].aide}</p>
      </div>

      <span className="modale__label">Joueurs</span>
      {invites.length === 0 ? (
        <p className="modale__aide">Personne d'autre n'est encore là.</p>
      ) : (
        <>
          <p className="modale__aide">Un joueur exclu ne peut revenir que si tu l'invites.</p>
          <ul className="liste-joueurs modale__liste">
            {invites.map((joueur) => (
              <li key={joueur.id} className="ligne-joueur">
                <Avatar pseudo={joueur.pseudo} />
                <div className="ligne-joueur__infos">
                  <span className="ligne-joueur__pseudo">{joueur.pseudo}</span>
                  <p className="ligne-joueur__detail">
                    {aExclure === joueur.id ? 'Exclure du lobby ?' : joueur.classe || 'Personnage non choisi'}
                  </p>
                </div>
                <div className="ligne-joueur__actions">
                  {aExclure === joueur.id ? (
                    <>
                      <button type="button" className="bouton" onClick={() => setAExclure(null)}>
                        Annuler
                      </button>
                      <button
                        type="button"
                        className="bouton bouton--danger"
                        onClick={() => {
                          setAExclure(null);
                          onExclure(joueur.id);
                        }}
                      >
                        Confirmer
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="bouton bouton--danger"
                      aria-label={`Exclure ${joueur.pseudo}`}
                      onClick={() => setAExclure(joueur.id)}
                    >
                      <UserX size={16} />
                      Exclure
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Modale>
  );
}
