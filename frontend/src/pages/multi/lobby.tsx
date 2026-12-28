import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useUniverse } from '../../context/multi/universeContext';
import { getGameById, modeLabels, modeDescriptions } from '../../context/multi/games';
import type { Game } from '../../context/multi/games';
import { useLobby } from '../../context/multi/lobbyContext';
import type { LobbyStatePayload } from '../../context/multi/lobbyContext';
import { getMoi } from '../../context/authSession';
import { libelleStatut, ouvrirPartie } from '../../connexion/gamesockets';
import type { LienPartie } from '../../connexion/gamesockets';
import JoueurCard from '../../composants/Joueurcard';
import PersonnageCard from '../../composants/Personnagecard';
import ChatBox from '../../composants/Chatbox';
import RepartitionStats from '../../composants/Repartitionstats';
import PresentationHeros from '../../composants/PresentationHeros';
import Avatar from '../../composants/Avatar';
import { AUCUN_POINT, getContenu } from '../../connexion/contenu';
import type { Contenu, Stats } from '../../connexion/contenu';
import { envoyerApi, messageErreur, traduire } from '../../connexion/api';
import { useSocial } from '../../context/SocialContext';
import '../../css/multi/lobby.css';

export default function lobby() {
  const { gameId } = useParams<{ gameId: string }>();
  const universe = useUniverse();
  const navigate = useNavigate();
  const { joueurs, messages, appliquerLobbyState, ajouterLobbyChat } = useLobby();

  const [monId, setMonId] = useState<string | null>(null);
  const [sessionPrête, setSessionPrête] = useState(false);
  const [game, setGame] = useState<Game | undefined>(undefined);
  const [chargementGame, setChargementGame] = useState(true);
  const [wsStatut, setWsStatut] = useState('Connexion lobby…');
  const lienRef = useRef<LienPartie | null>(null);

  useEffect(() => {
    let annule = false;
    getMoi()
      .then((moi) => {
        if (!annule) setMonId(moi.id);
      })
      .catch(() => {
        if (!annule) setMonId(null);
      })
      .finally(() => {
        if (!annule) setSessionPrête(true);
      });
    return () => {
      annule = true;
    };
  }, []);

  useEffect(() => {
    if (!gameId || !monId) {
      if (!gameId) setChargementGame(false);
      return;
    }
    let annule = false;
    setChargementGame(true);

    getGameById(gameId)
      .then((resultat) => !annule && setGame(resultat))
      .catch((err) => !annule && setWsStatut(messageErreur(err)))
      .finally(() => !annule && setChargementGame(false));

    return () => {
      annule = true;
    };
  }, [gameId, monId]);

  useEffect(() => {
    if (!gameId || !monId) return;

    const allerJouer = () => {
      if (universe) navigate(`/univers/${universe.id}/partie/${gameId}/jouer`);
    };

    const lien = ouvrirPartie(gameId, {
      surStatut: (statut) => setWsStatut(libelleStatut[statut]),
      surOuverture: (envoyer) => envoyer({ type: 'lobby_sync' }),
      surMessage: (data) => {
        if (data.type === 'error') {
          setWsStatut(traduire(data.text || 'Erreur lobby'));
        } else if (data.type === 'lobby_state') {
          appliquerLobbyState(data as LobbyStatePayload, monId);
          // Partie déjà lancée : on y entre directement.
          if (data.started) allerJouer();
        } else if (data.type === 'lobby_chat') {
          ajouterLobbyChat(data, monId);
        } else if (data.type === 'lobby_start') {
          allerJouer();
        }
      },
    });
    lienRef.current = lien;

    return () => {
      lien.fermer();
      lienRef.current = null;
    };
  }, [gameId, monId]);

  const { amis } = useSocial();
  const [contenu, setContenu] = useState<Contenu | null>(null);
  const [points, setPoints] = useState<Stats>(AUCUN_POINT);
  const [invites, setInvites] = useState<Record<string, string>>({});

  useEffect(() => {
    let annule = false;
    getContenu()
      .then((c) => !annule && setContenu(c))
      .catch((err) => !annule && setWsStatut(messageErreur(err)));
    return () => {
      annule = true;
    };
  }, []);

  const envoyerWs = (payload: object) => {
    lienRef.current?.envoyer(payload);
  };

  if (!sessionPrête || chargementGame) {
    return (
      <div className="page-lobby page-lobby--introuvable">
        <p>Chargement de la partie…</p>
      </div>
    );
  }

  if (!monId) {
    return (
      <div className="page-lobby page-lobby--introuvable">
        <p>Connecte-toi pour entrer dans le lobby.</p>
        <Link to="/connexion">Connexion</Link>
      </div>
    );
  }

  if (!universe || !game) {
    return (
      <div className="page-lobby page-lobby--introuvable">
        <p>Partie introuvable.</p>
        <Link to="/hub">Retour aux univers</Link>
      </div>
    );
  }

  const vous = joueurs.find((joueur) => joueur.id === monId);
  const nombrePrets = joueurs.filter((joueur) => joueur.pret).length;
  const placesMax = game.joueursMax;
  const minimumPourLancer = game.mode === 'solo' ? 1 : 2;
  const presentsPrets = joueurs.length > 0 && nombrePrets === joueurs.length;
  const assezDeJoueurs = joueurs.length >= minimumPourLancer;
  const estHote = monId === game.hote;
  const peutLancer = estHote && presentsPrets && assezDeJoueurs;

  const basculerMonStatut = () => {
    envoyerWs({ type: 'lobby_ready', ready: !vous?.pret });
  };

  const choisirPerso = (personnageId: string, nouveaux = points) => {
    envoyerWs({ type: 'lobby_pick', personnageId, points: nouveaux });
  };

  const repartir = (nouveaux: Stats) => {
    setPoints(nouveaux);
    if (vous?.personnageId) choisirPerso(vous.personnageId, nouveaux);
  };

  const inviter = async (id: string) => {
    try {
      const { enLigne } = await envoyerApi<{ enLigne: boolean }>('/invitations', { gameId: game.gameId, userId: id });
      setInvites((avant) => ({ ...avant, [id]: enLigne ? 'Invité' : 'Invité, hors ligne' }));
    } catch (err) {
      setInvites((avant) => ({ ...avant, [id]: messageErreur(err) }));
    }
  };

  const heros = contenu?.personnages.find((p) => p.id === vous?.personnageId);
  const aInviter = amis.filter((a) => !joueurs.some((j) => j.id === a.id));

  const envoyerMessage = (texte: string) => {
    envoyerWs({ type: 'lobby_chat', text: texte });
  };

  const lancerLaPartie = () => {
    if (!peutLancer) return;
    envoyerWs({ type: 'lobby_start' });
  };

  return (
    <div
      className="page-lobby"
      style={{ '--image-fond': `url(${universe.cover})` } as CSSProperties}
    >
      <div className="page-lobby__contenu">
        <header className="page-lobby__entete">
          <h1 className="page-lobby__titre-univers">{universe.nom}</h1>
          <p className="page-lobby__ambiance">« {universe.ambiance} »</p>
          {wsStatut && <p>{wsStatut}</p>}
        </header>

        <div className="page-lobby__grille">
          <section className="panneau-briefing">
            <p className="panneau-briefing__label">{contenu?.objectif?.nom ?? 'Briefing'}</p>
            <h2 className="panneau-briefing__titre">{game.titre}</h2>
            <p className="panneau-briefing__narration">{contenu?.objectif?.description}</p>

            <div className="panneau-briefing__recompenses">
              <span>
                Récompense : <strong>{contenu?.objectif?.xp ?? '…'} XP</strong> pour les vainqueurs
              </span>
              <span className="panneau-briefing__difficulte">Difficulté : {contenu?.objectif?.difficulte ?? '…'}</span>
            </div>

            <details className="panneau-briefing__info">
              <summary>Comment gagner plus d’expérience ?</summary>
              <p>Les quêtes menées en chemin, comme celle de la Dame du Lac, rapportent aussi de l’expérience, même en cas de défaite.</p>
            </details>

            <div className="panneau-briefing__section">
              <p className="panneau-briefing__sous-titre">Mode de jeu</p>
              <div className="mode-fige">
                <p className="mode-fige__nom">{modeLabels[game.mode]}</p>
                <p className="mode-fige__description">{modeDescriptions[game.mode]}</p>
              </div>
            </div>

            <div className="panneau-briefing__section">
              <p className="panneau-briefing__sous-titre">Personnage prédéfini</p>
              <div className="grille-personnages">
                {!contenu ? (
                  <p className="panneau-briefing__chargement">Chargement des personnages…</p>
                ) : (
                  contenu.personnages.map((personnage) => {
                    const pris = joueurs.some(
                      (joueur) => joueur.id !== monId && joueur.personnageId === personnage.id,
                    );
                    return (
                      <PersonnageCard
                        key={personnage.id}
                        personnage={personnage}
                        selectionne={vous?.personnageId === personnage.id}
                        pris={pris}
                        onSelectionner={() => choisirPerso(personnage.id)}
                      />
                    );
                  })
                )}
              </div>
            </div>

            {heros && <PresentationHeros personnage={heros} />}

            {contenu && (
              <div className="panneau-briefing__section">
                <RepartitionStats
                  bases={heros?.stats}
                  bonus={points}
                  points={contenu.repartition.points}
                  max={contenu.repartition.max}
                  onChange={repartir}
                />
              </div>
            )}
          </section>

          <aside className="panneau-joueurs">
            <div className="panneau-joueurs__entete">
              <p className="panneau-joueurs__label">Joueurs</p>
              <span className="panneau-joueurs__compte">
                {joueurs.length}/{placesMax} joueurs · {nombrePrets} prêts
              </span>
            </div>

            <div className="panneau-joueurs__barre">
              <div
                className="panneau-joueurs__progression"
                style={{
                  width: `${placesMax === 0 ? 0 : (joueurs.length / placesMax) * 100}%`,
                }}
              />
            </div>

            <div className="panneau-joueurs__liste">
              {joueurs.map((joueur) => (
                <JoueurCard key={joueur.id} joueur={joueur} estHote={joueur.id === game.hote} />
              ))}
            </div>

            {joueurs.length < placesMax && (
              <details className="panneau-joueurs__invitations">
                <summary>Inviter un ami</summary>
                <ul>
                  {aInviter.map((ami) => (
                    <li key={ami.id}>
                      <Avatar pseudo={ami.pseudo} embleme={ami.avatar} taille={28} eteint={ami.statut === 'hors-ligne'} />
                      <span>{ami.pseudo}</span>
                      {invites[ami.id] ? (
                        <em>{invites[ami.id]}</em>
                      ) : (
                        <button type="button" onClick={() => inviter(ami.id)}>Inviter</button>
                      )}
                    </li>
                  ))}
                  {aInviter.length === 0 && <li>Aucun ami à inviter. Ajoute-les depuis l’accueil.</li>}
                </ul>
                <p>Ou donne ce code : <code>{game.gameId}</code></p>
              </details>
            )}

            <ChatBox messages={messages} onEnvoyer={envoyerMessage} />

            <button type="button" className="bouton-pret" onClick={basculerMonStatut}>
              {vous?.pret ? 'Rengainer' : 'Dégainer'}
            </button>

            <button
              type="button"
              className="bouton-lancer"
              onClick={lancerLaPartie}
              disabled={!peutLancer}
            >
              {peutLancer
                ? 'Lancer la partie'
                : !assezDeJoueurs
                  ? `Il faut au moins ${minimumPourLancer} joueurs (${joueurs.length}/${placesMax})`
                  : `En attente (${joueurs.length}/${placesMax} · ${nombrePrets} prêts)`}
            </button>
          </aside>
        </div>
      </div>
    </div>
  );
}