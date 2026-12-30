import type { Reprise } from '../context/multi/lobbyContext';
import type { LobbyPlayer } from '../context/multi/lobbyContext';
import { Illustration } from './jeu/Dessins';
import '../css/multi/ChoixReprise.css';

interface ChoixRepriseProps {
  reprise: Reprise;
  joueurs: LobbyPlayer[];
  monId: string;
  verrouille: boolean;
  onChoisir: (place: string) => void;
}

/** Lobby d'une sauvegarde : chaque héros attend son joueur, dans l'état où il était. */
export default function ChoixReprise({ reprise, joueurs, monId, verrouille, onChoisir }: ChoixRepriseProps) {
  // Un ancien joueur retrouve toujours le sien : il n'a rien à choisir.
  const jyJouais = reprise.places.some((place) => place.id === monId);

  return (
    <>
      <p className="panneau-briefing__sous-titre">
        {jyJouais
          ? 'Tu retrouves ton personnage. Les autres attendent leur joueur, ou un remplaçant.'
          : 'Tu n’étais pas dans cette partie : choisis le personnage que tu reprends, tel qu’il a été laissé.'}
      </p>
      <ul className="choix-reprise">
        {reprise.places.map((place) => {
          const occupant = joueurs.find((joueur) => joueur.place === place.id);
          const aMoi = occupant?.id === monId;
          return (
            <li key={place.id} className={`heros-sauve ${aMoi ? 'heros-sauve--choisi' : ''}`}>
              <Illustration className="heros-sauve__portrait" genre="heros" modele={place.classe} nom={place.personnage} buste />
              <div className="heros-sauve__infos">
                <h3>
                  {place.personnage} <small>{place.classe}</small>
                </h3>
                <p>
                  {place.mort ? 'Tombé au combat' : `${place.pv}/${place.pvMax} PV`}, {place.lieu}
                </p>
                <p className="heros-sauve__objets">
                  {place.objets.length ? place.objets.join(', ') : 'Aucun objet'}
                </p>
              </div>
              {aMoi ? (
                <span className="heros-sauve__etat">C’est toi</span>
              ) : occupant ? (
                <span className="heros-sauve__etat">Repris par {occupant.pseudo}</span>
              ) : jyJouais ? (
                <span className="heros-sauve__etat">{place.username} est attendu</span>
              ) : (
                <button type="button" className="bouton" onClick={() => onChoisir(place.id)} disabled={verrouille}>
                  Reprendre
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
