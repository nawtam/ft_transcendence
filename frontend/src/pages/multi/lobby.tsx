import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Copy, DoorOpen, UserPlus } from 'lucide-react';
import { useUniverse } from '../../context/multi/universeContext';
import {
  cheminPartie,
  getGameById,
  modeLabels,
  modeDescriptions,
  quitterPartie,
  rejoindrePartie,
} from '../../context/multi/games';
import type { Game } from '../../context/multi/games';
import { getPersonnagesByUniverse } from '../../context/multi/Personnages';
import type { Personnage } from '../../context/multi/Personnages';
import { getObjectif } from '../../context/multi/objectifs';
import type { Objectif } from '../../context/multi/objectifs';
import { useLobby } from '../../context/multi/lobbyContext';
import type { LobbyStatePayload } from '../../context/multi/lobbyContext';
import { useJoueurConnecte } from '../../context/JoueurContext';
import { traduireErreur } from '../../back/client';
import { libelleStatut, messageErreur, ouvrirPartie } from '../../connexion/partie';
import type { LienPartie, StatutPartie } from '../../connexion/partie';
import JoueurCard from '../../composants/Joueurcard';
import PersonnageCard from '../../composants/Personnagecard';
import ChatBox from '../../composants/Chatbox';
import ChoixReprise from '../../composants/ChoixReprise';
import ModaleInviter from '../../composants/ModaleInviter';
import RepartitionStats, { BONUS_VIDE } from '../../composants/Repartitionstats';
import type { Bonus } from '../../composants/Repartitionstats';
import { useTitrePage } from '../../utils/useTitrePage';
import '../../css/multi/lobby.css';

// Pourquoi le serveur nous a fait sortir du lobby.
type Sortie = 'quitte' | 'absent' | 'exclu' | 'refuse';

const TEXTES_SORTIE: Record<Sortie, string> = {
  quitte: 'Tu as quitté ce lobby.',
  absent: 'Tu étais absent depuis trop longtemps : ta place a été libérée.',
  exclu: 'L’hôte t’a exclu de ce lobby.',
  refuse: 'Tu ne fais pas partie de ce lobby.',
};

const MINIMUM_POUR_LANCER = 2;

export default function Lobby() {
  const { gameId } = useParams<{ gameId: string }>();
  const universe = useUniverse();
  const navigate = useNavigate();
  const { id: monId } = useJoueurConnecte();
  const { etat, joueurs, messages, appliquerLobbyState, ajouterLobbyChat } = useLobby();

  const [game, setGame] = useState<Game | undefined>(undefined);
  const [chargementGame, setChargementGame] = useState(true);
  const [statut, setStatut] = useState<StatutPartie>('connexion');
  const [sortie, setSortie] = useState<Sortie | null>(null);
  const [enDepart, setEnDepart] = useState(false);
  const [erreur, setErreur] = useState('');
  // Incrémenté pour rouvrir la connexion après être revenu dans le lobby.
  const [tentative, setTentative] = useState(0);
  const [modaleInviterOuverte, setModaleInviterOuverte] = useState(false);
  const lienRef = useRef<LienPartie | null>(null);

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
    setSortie(null);

    const allerEnJeu = (universeId: string | null | undefined) =>
      navigate(cheminPartie({ gameId, universeId: universeId || universe?.id, demarree: true }), { replace: true });

    const lien = ouvrirPartie(gameId, {
      surStatut: (nouveau) => {
        setStatut(nouveau);
        // Refus sans explication : on n'était pas inscrit en arrivant.
        if (nouveau === 'refuse') setSortie((raison) => raison ?? 'refuse');
      },
      surOuverture: (envoyer) => {
        setErreur('');
        envoyer({ type: 'lobby_sync' });
      },
      surMessage: (data) => {
        switch (data.type) {
          case 'error':
            setErreur(traduireErreur(data.text));
            break;
          case 'lobby_left':
            setSortie(data.raison in TEXTES_SORTIE ? data.raison : 'quitte');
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
      },
    });
    lienRef.current = lien;

    return () => {
      lien.fermer();
      lienRef.current = null;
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
    setErreur('');
    if (!lienRef.current?.envoyer(payload)) setErreur("Tu n'es plus connecté au lobby.");
  };

  // Prévient le serveur avant de changer de page : la place est libérée tout de suite.
  const quitter = async () => {
    if (!gameId) return;
    setErreur('');
    setEnDepart(true);
    try {
      await quitterPartie(gameId);
      navigate(`/univers/${universe?.id ?? ''}`);
    } catch (err) {
      setErreur(messageErreur(err));
      setEnDepart(false);
    }
  };

  const revenir = async () => {
    if (!gameId) return;
    setErreur('');
    try {
      await rejoindrePartie(gameId, { universeId: universe?.id });
      setTentative((n) => n + 1);
    } catch (err) {
      setErreur(messageErreur(err));
    }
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

  if (sortie && !enDepart) {
    return (
      <main className="page-contenu etat-vide">
        <p>{TEXTES_SORTIE[sortie]}</p>
        {erreur && (
          <p className="message-erreur" role="alert">
            {erreur}
          </p>
        )}
        <p className="page-lobby__sortie">
          {sortie !== 'exclu' && (
            <button type="button" className="bouton bouton--plein" onClick={revenir}>
              Rejoindre le lobby
            </button>
          )}
          <Link to={`/univers/${universe.id}`} className="bouton">
            Voir les autres parties
          </Link>
        </p>
      </main>
    );
  }

  const vous = joueurs.find((joueur) => joueur.id === monId);
  const monPersonnage = personnages.find((p) => p.id === vous?.personnageId);
  const jeSuisPret = Boolean(vous?.pret);
  const nombrePrets = joueurs.filter((joueur) => joueur.pret).length;
  // L'état du lobby fait foi : l'hôte change quand le précédent s'en va.
  const hote = etat?.hote ?? game.hote;
  const placesMax = etat?.joueursMax ?? game.joueursMax;
  const reprise = etat?.reprise ?? null;
  const tousPrets = joueurs.length > 0 && nombrePrets === joueurs.length;
  const assezDeJoueurs = joueurs.length >= MINIMUM_POUR_LANCER;
  const estHote = monId === hote;
  const peutLancer = estHote && tousPrets && assezDeJoueurs;
  const persoManquant = reprise ? !vous?.place : personnages.length > 0 && !monPersonnage;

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
        <button type="button" className="bouton-quitter" onClick={quitter} disabled={enDepart}>
          <DoorOpen size={20} aria-hidden="true" />
          Quitter le lobby
        </button>

        <header className="page-lobby__entete">
          <h1 className="page-lobby__titre-univers">{universe.nom}</h1>
          <p className="page-lobby__ambiance">« {universe.ambiance} »</p>
        </header>

        {(statut === 'reconnexion' || statut === 'session-expiree') && (
          <p className="page-lobby__coupure" role="status">
            {libelleStatut[statut]}
          </p>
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

            {reprise && (
              <div className="panneau-briefing__section">
                <p className="panneau-briefing__reprise">
                  Reprise de « {reprise.nom} », au tour {reprise.tour}
                </p>
                <ChoixReprise
                  reprise={reprise}
                  joueurs={joueurs}
                  monId={monId}
                  verrouille={jeSuisPret}
                  onChoisir={(place) => envoyerWs({ type: 'lobby_pick', place })}
                />
              </div>
            )}

            {!reprise && (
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
            )}

            {!reprise && monPersonnage && (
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
                <JoueurCard key={joueur.id} joueur={joueur} estHote={joueur.id === hote} />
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
        <ModaleInviter
          gameId={game.gameId}
          presents={joueurs.map((joueur) => joueur.id)}
          onFermer={() => setModaleInviterOuverte(false)}
        />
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
