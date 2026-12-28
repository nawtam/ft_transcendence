import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Copy, RotateCw, UserPlus } from 'lucide-react';
import { useUniverse } from '../../context/multi/universeContext';
import { getGameById, modeLabels, modeDescriptions } from '../../context/multi/games';
import type { Game } from '../../context/multi/games';
import { getPersonnagesByUniverse } from '../../context/multi/Personnages';
import type { Personnage } from '../../context/multi/Personnages';
import { getObjectif } from '../../context/multi/objectifs';
import type { Objectif } from '../../context/multi/objectifs';
import { useLobby } from '../../context/multi/lobbyContext';
import type { LobbyStatePayload } from '../../context/multi/lobbyContext';
import { ensureMoi } from '../../context/authSession';
import { useJoueurConnecte } from '../../context/JoueurContext';
import { traduireErreur } from '../../back/client';
import JoueurCard from '../../composants/Joueurcard';
import PersonnageCard from '../../composants/Personnagecard';
import ChatBox from '../../composants/Chatbox';
import ModaleInviter from '../../composants/ModaleInviter';
import RepartitionStats, { BONUS_VIDE } from '../../composants/Repartitionstats';
import type { Bonus } from '../../composants/Repartitionstats';
import { useTitrePage } from '../../utils/useTitrePage';
import '../../css/multi/lobby.css';

type StatutLobby = 'connexion' | 'connecte' | 'deconnecte';

const MINIMUM_POUR_LANCER = 2;

export default function Lobby() {
  const { gameId } = useParams<{ gameId: string }>();
  const universe = useUniverse();
  const navigate = useNavigate();
  const { id: monId } = useJoueurConnecte();
  const { joueurs, messages, appliquerLobbyState, ajouterLobbyChat } = useLobby();

  const [game, setGame] = useState<Game | undefined>(undefined);
  const [chargementGame, setChargementGame] = useState(true);
  const [statut, setStatut] = useState<StatutLobby>('connexion');
  const [erreur, setErreur] = useState('');
  // Incrémenté pour relancer la connexion après une coupure.
  const [tentative, setTentative] = useState(0);
  const [modaleInviterOuverte, setModaleInviterOuverte] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  const [personnages, setPersonnages] = useState<Personnage[]>([]);
  const [chargementPersonnages, setChargementPersonnages] = useState(true);
  const [objectif, setObjectif] = useState<Objectif | null>(null);
  const [bonus, setBonus] = useState<Bonus>(BONUS_VIDE);

  useTitrePage(game?.titre);

  useEffect(() => {
    if (!gameId) return;
    let annule = false;
    setChargementGame(true);

    getGameById(gameId, universe?.id)
      .catch(() => undefined)
      .then((resultat) => {
        if (annule) return;
        setGame(resultat);
        setChargementGame(false);
      });

    return () => {
      annule = true;
    };
  }, [gameId, universe?.id]);

  useEffect(() => {
    if (!gameId) return;
    let annule = false;
    let ws: WebSocket | null = null;

    const allerEnJeu = (universeId: string | null | undefined) =>
      navigate(`/univers/${universeId || universe?.id}/partie/${gameId}/jouer`, { replace: true });

    const connecter = async () => {
      setStatut('connexion');
      // Le WebSocket lit le cookie de session : on s'assure qu'il est encore valable.
      const moi = await ensureMoi();
      if (annule) return;
      if (!moi) {
        setStatut('deconnecte');
        setErreur('Ta session a expiré. Reconnecte-toi.');
        return;
      }

      const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
      ws = new WebSocket(
        `${proto}://${window.location.host}/api/game?gameId=${encodeURIComponent(gameId)}`,
      );
      wsRef.current = ws;

      ws.onopen = () => {
        setStatut('connecte');
        setErreur('');
        ws?.send(JSON.stringify({ type: 'lobby_sync' }));
      };
      ws.onclose = () => {
        if (!annule) setStatut('deconnecte');
      };

      ws.onmessage = (event) => {
        let data;
        try {
          data = JSON.parse(String(event.data));
        } catch {
          return;
        }
        switch (data.type) {
          case 'error':
            setErreur(traduireErreur(data.text));
            break;
          case 'lobby_state':
            // Partie déjà lancée (retour après une déconnexion) : on rejoint le jeu.
            if (data.started) allerEnJeu(data.universeId);
            else appliquerLobbyState(data as LobbyStatePayload, monId);
            break;
          case 'lobby_chat':
            ajouterLobbyChat(data, monId);
            break;
          case 'lobby_start':
            allerEnJeu(data.universeId);
            break;
        }
      };
    };

    connecter();

    return () => {
      annule = true;
      ws?.close();
      wsRef.current = null;
    };
    // appliquerLobbyState / ajouterLobbyChat ne lisent que leurs arguments.
  }, [gameId, monId, tentative]);

  useEffect(() => {
    if (!universe) return;
    let annule = false;
    setChargementPersonnages(true);

    getPersonnagesByUniverse(universe.id).then((liste) => {
      if (!annule) {
        setPersonnages(liste);
        setChargementPersonnages(false);
      }
    });

    return () => {
      annule = true;
    };
  }, [universe]);

  const mode = game?.mode;
  useEffect(() => {
    if (!universe || !mode) return;
    let annule = false;
    getObjectif(universe.id, mode).then((resultat) => {
      if (!annule) setObjectif(resultat);
    });
    return () => {
      annule = true;
    };
  }, [universe, mode]);

  const envoyerWs = (payload: object) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      setErreur("Tu n'es plus connecté au lobby.");
      return;
    }
    setErreur('');
    ws.send(JSON.stringify(payload));
  };

  if (chargementGame) {
    return <p className="page-contenu etat-vide">Chargement de la partie…</p>;
  }

  if (!universe || !game) {
    return (
      <main className="page-contenu etat-vide">
        <p>Cette partie n'existe plus.</p>
        <Link to="/" className="lien-retour">
          <ArrowLeft size={15} />
          Retour aux univers
        </Link>
      </main>
    );
  }

  const vous = joueurs.find((joueur) => joueur.id === monId);
  const monPersonnage = personnages.find((p) => p.id === vous?.personnageId);
  const jeSuisPret = Boolean(vous?.pret);
  const nombrePrets = joueurs.filter((joueur) => joueur.pret).length;
  const placesMax = game.joueursMax;
  const tousPrets = joueurs.length > 0 && nombrePrets === joueurs.length;
  const assezDeJoueurs = joueurs.length >= MINIMUM_POUR_LANCER;
  const estHote = monId === game.hote;
  const peutLancer = estHote && tousPrets && assezDeJoueurs;
  const persoManquant = personnages.length > 0 && !monPersonnage;

  // `stats` part avec le statut prêt. Le serveur l'ignore pour l'instant :
  // il restera à la lire dans setLobbyReady (services/game).
  const basculerMonStatut = () => {
    const stats = monPersonnage && {
      force: monPersonnage.statsDeBase.force + bonus.force,
      agilite: monPersonnage.statsDeBase.agilite + bonus.agilite,
      intelligence: monPersonnage.statsDeBase.intelligence + bonus.intelligence,
      charisme: monPersonnage.statsDeBase.charisme + bonus.charisme,
    };
    envoyerWs({ type: 'lobby_ready', ready: !jeSuisPret, stats });
  };

  const choisirPerso = (personnage: Personnage) => {
    if (personnage.id === vous?.personnageId) return;
    setBonus(BONUS_VIDE);
    envoyerWs({ type: 'lobby_pick', personnageId: personnage.id, classe: personnage.classe });
  };

  let labelLancer = 'Lancer la partie';
  if (!assezDeJoueurs) labelLancer = `Il faut au moins ${MINIMUM_POUR_LANCER} joueurs`;
  else if (!tousPrets) labelLancer = `En attente : ${nombrePrets} sur ${joueurs.length} prêts`;

  return (
    <main
      className="page-lobby"
      style={{ '--image-fond': `url(${universe.cover})` } as CSSProperties}
    >
      <div className="page-lobby__contenu">
        <Link to={`/univers/${universe.id}`} className="lien-retour">
          <ArrowLeft size={15} />
          Quitter le lobby
        </Link>

        <header className="page-lobby__entete">
          <h1 className="page-lobby__titre-univers">{universe.nom}</h1>
          <p className="page-lobby__ambiance">« {universe.ambiance} »</p>
        </header>

        {statut === 'deconnecte' && (
          <div className="page-lobby__coupure" role="status">
            <span>La connexion au lobby est coupée.</span>
            <button type="button" className="bouton" onClick={() => setTentative((n) => n + 1)}>
              <RotateCw size={15} />
              Se reconnecter
            </button>
          </div>
        )}

        <div className="page-lobby__grille">
          <section className="panneau-briefing">
            <p className="panneau-briefing__label">Briefing</p>
            <h2 className="panneau-briefing__titre">{game.titre}</h2>

            {objectif && (
              <div className="panneau-briefing__objectif">
                <p className="panneau-briefing__sous-titre">
                  Objectif : {objectif.nom}
                  <span className="panneau-briefing__difficulte">Difficulté {objectif.difficulte.toLowerCase()}</span>
                </p>
                <p className="panneau-briefing__narration">{objectif.description}</p>
              </div>
            )}

            <div className="panneau-briefing__section">
              <p className="panneau-briefing__sous-titre">Mode de jeu</p>
              <div className="mode-fige">
                <p className="mode-fige__nom">{modeLabels[game.mode]}</p>
                <p className="mode-fige__description">{modeDescriptions[game.mode]}</p>
              </div>
            </div>

            <div className="panneau-briefing__section">
              <p className="panneau-briefing__sous-titre">Personnage</p>
              <div className="grille-personnages">
                {chargementPersonnages ? (
                  <p className="panneau-briefing__chargement">Chargement des personnages…</p>
                ) : (
                  personnages.map((personnage) => (
                    <PersonnageCard
                      key={personnage.id}
                      personnage={personnage}
                      selectionne={vous?.personnageId === personnage.id}
                      pris={joueurs.some(
                        (joueur) => joueur.id !== monId && joueur.personnageId === personnage.id,
                      )}
                      verrouille={jeSuisPret}
                      onSelectionner={() => choisirPerso(personnage)}
                    />
                  ))
                )}
              </div>
              {monPersonnage && (
                <div className="fiche-personnage">
                  <p>{monPersonnage.description}</p>
                  <p>
                    <strong>{monPersonnage.capacite.nom}.</strong> {monPersonnage.capacite.description}
                  </p>
                </div>
              )}
            </div>

            {monPersonnage && (
              <div className="panneau-briefing__section">
                <RepartitionStats
                  personnage={monPersonnage}
                  bonus={bonus}
                  onChanger={setBonus}
                  verrouille={jeSuisPret}
                />
              </div>
            )}
          </section>

          <aside className="panneau-joueurs">
            <div className="panneau-joueurs__entete">
              <p className="panneau-joueurs__label">Joueurs</p>
              <span className="panneau-joueurs__compte">
                {joueurs.length}/{placesMax} · {nombrePrets} {nombrePrets > 1 ? 'prêts' : 'prêt'}
              </span>
            </div>

            <div className="panneau-joueurs__barre">
              <div
                className="panneau-joueurs__progression"
                style={{ width: `${placesMax === 0 ? 0 : (joueurs.length / placesMax) * 100}%` }}
              />
            </div>

            <div className="panneau-joueurs__liste">
              {joueurs.map((joueur) => (
                <JoueurCard key={joueur.id} joueur={joueur} estHote={joueur.id === game.hote} />
              ))}
            </div>

            {joueurs.length < placesMax && (
              <div className="panneau-joueurs__inviter">
                <button type="button" className="bouton" onClick={() => setModaleInviterOuverte(true)}>
                  <UserPlus size={16} />
                  Inviter un ami
                </button>
                <CopierCode code={game.gameId} />
              </div>
            )}

            <ChatBox
              messages={messages}
              onEnvoyer={(texte) => envoyerWs({ type: 'lobby_chat', text: texte })}
            />

            {erreur && (
              <p className="message-erreur" role="alert">
                {erreur}
              </p>
            )}

            <button
              type="button"
              className="bouton-pret"
              onClick={basculerMonStatut}
              disabled={!jeSuisPret && persoManquant}
            >
              {jeSuisPret ? 'Rengainer' : persoManquant ? 'Choisis un personnage' : 'Dégainer'}
            </button>

            {estHote ? (
              <button
                type="button"
                className="bouton-lancer"
                onClick={() => envoyerWs({ type: 'lobby_start' })}
                disabled={!peutLancer}
              >
                {labelLancer}
              </button>
            ) : (
              <p className="panneau-joueurs__attente">
                L'hôte lancera la partie quand tout le monde sera prêt.
              </p>
            )}
          </aside>
        </div>
      </div>

      {modaleInviterOuverte && (
        <ModaleInviter gameId={game.gameId} onFermer={() => setModaleInviterOuverte(false)} />
      )}
    </main>
  );
}

function CopierCode({ code }: { code: string }) {
  const [copie, setCopie] = useState(false);

  const copier = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopie(true);
      setTimeout(() => setCopie(false), 2000);
    } catch {
      // Presse-papiers refusé (hors HTTPS par ex.) : le code reste sélectionnable.
    }
  };

  return (
    <div className="code-partie">
      <span className="code-partie__label">Code de la partie</span>
      <code className="code-partie__code">{code}</code>
      <button type="button" className="bouton-icone" onClick={copier} aria-label="Copier le code">
        {copie ? <Check size={17} /> : <Copy size={17} />}
      </button>
    </div>
  );
}
