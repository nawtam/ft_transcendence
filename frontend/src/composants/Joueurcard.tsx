import type { LobbyPlayer } from '../context/multi/lobbyContext';
import { Illustration } from './jeu/Dessins';
import '../css/multi/Joueurcard.css';

interface JoueurCardProps {
  joueur: LobbyPlayer;
  // Nom du personnage choisi
  personnage?: string;
  estHote?: boolean;
}

export default function JoueurCard({ joueur, personnage, estHote = false }: JoueurCardProps) {
  const initiale = joueur.pseudo.charAt(0).toUpperCase();

  return (
    <div className="carte-joueur">
      {joueur.classe ? (
        <Illustration className="carte-joueur__portrait" genre="heros" modele={joueur.classe} nom={joueur.classe} buste />
      ) : (
        <span className="carte-joueur__avatar">{initiale}</span>
      )}
      <div className="carte-joueur__infos">
        <p className="carte-joueur__pseudo">
          {joueur.pseudo}
          {estHote && (
            <span className="carte-joueur__couronne" title="Hôte">
              👑
            </span>
          )}
        </p>
        <p className="carte-joueur__classe">{personnage ?? (joueur.classe || 'Personnage non choisi')}</p>
      </div>
      <span className={`carte-joueur__statut ${joueur.pret ? 'carte-joueur__statut--pret' : ''}`}>
        {joueur.pret ? '✓ Prêt' : 'En attente'}
      </span>
    </div>
  );
}