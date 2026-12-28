import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link, useParams } from 'react-router-dom';
import ChatBox from '../../composants/Chatbox';
import EcranFin from '../../composants/jeu/EcranFin';
import { FicheCompagnon, MaFiche } from '../../composants/jeu/FenetreFiche';
import FenetreObjet from '../../composants/jeu/FenetreObjet';
import FenetreQuetes from '../../composants/jeu/FenetreQuetes';
import FenetreSauvegarder from '../../composants/jeu/FenetreSauvegarder';
import Figurine from '../../composants/jeu/Figurine';
import MiniCarte from '../../composants/jeu/MiniCarte';
import SceneTheatre from '../../composants/jeu/SceneTheatre';
import Illustration from '../../composants/Illustration';
import { messageErreur, traduire } from '../../connexion/api';
import { getContenu, type Personnage } from '../../connexion/contenu';
import { libelleStatut, ouvrirPartie } from '../../connexion/gamesockets';
import type { LienPartie, StatutPartie } from '../../connexion/gamesockets';
import type { Equipier, EtatJoueur, EtatTour, FinPartie, Objet } from '../../connexion/partie';
import { useJoueur } from '../../context/JoueurContext';
import { getGameById } from '../../context/multi/games';
import type { LobbyMessage } from '../../context/multi/lobbyContext';
import { useUniverse } from '../../context/multi/universeContext';
import '../../css/multi/game.css';

/** auteurId : joueur à l'origine du message, affiché sous le nom de son personnage. */
interface Message extends LobbyMessage {
  auteurId?: string;
}

type Fenetre = { type: 'quetes' | 'fiche' | 'sauver' } | { type: 'compagnon'; id: string } | { type: 'objet'; objet: Objet };

// La scène reste lisible : au-delà, les figurines se marcheraient dessus.
const MAX_OBJETS = 3;
const PREMIERES_IDEES = ['Que dois-je faire ?', 'Je regarde autour de moi', 'Où puis-je aller ?'];

export default function Game() {
  const { gameId } = useParams<{ gameId: string }>();
  const universe = useUniverse();
  const { moi, rafraichir } = useJoueur();
  const monId = moi?.id ?? null;
  const [messages, setMessages] = useState<Message[]>([]);
  const [idees, setIdees] = useState<string[]>(PREMIERES_IDEES);
  const [statut, setStatut] = useState<StatutPartie>('connexion');
  const [turn, setTurn] = useState<EtatTour | null>(null);
  const [etat, setEtat] = useState<EtatJoueur | null>(null);
  const [equipe, setEquipe] = useState<Equipier[]>([]);
  const [fin, setFin] = useState<FinPartie | null>(null);
  const [finLue, setFinLue] = useState(false);
  const [personnages, setPersonnages] = useState<Personnage[]>([]);
  const [hote, setHote] = useState<{ id: string; titre: string } | null>(null);
  const [fenetre, setFenetre] = useState<Fenetre | null>(null);
  const [sauvegarde, setSauvegarde] = useState<{ ok: boolean; error?: string } | null>(null);
  const lienRef = useRef<LienPartie | null>(null);

  const ajouter = (auteur: string, texte: string, auteurId?: string) =>
    setMessages((prev) => [...prev, { id: `${Date.now()}-${prev.length}`, auteur, texte, auteurId }]);

  useEffect(() => {
    let annule = false;
    // Les portraits sont un confort : sans eux, la partie se joue quand même.
    getContenu().then((c) => !annule && setPersonnages(c.personnages)).catch(() => {});
    return () => {
      annule = true;
    };
  }, []);

  useEffect(() => {
    if (!gameId || !monId) return;
    let annule = false;
    getGameById(gameId)
      .then((partie) => !annule && partie && setHote({ id: String(partie.hote), titre: partie.titre }))
      .catch((err) => !annule && ajouter('Erreur', messageErreur(err)));

    const lien = ouvrirPartie(gameId, {
      surStatut: setStatut,
      surOuverture: (envoyer) => {
        envoyer({ type: 'turn_sync' });
        envoyer({ type: 'lobby_sync' });
      },
      surMessage: (data) => {
        switch (data.type) {
          case 'error':
            ajouter('Erreur', traduire(data.text || data.error || 'Erreur inconnue.'));
            return;
          case 'turn_state':
            setTurn(data);
            return;
          case 'player_state':
            setEtat(data);
            return;
          case 'party_state':
            setEquipe(Array.isArray(data.players) ? data.players : []);
            return;
          case 'game_end':
            setFin(data);
            rafraichir();
            return;
          case 'game_loaded':
            setFin(null);
            setFinLue(false);
            setIdees(PREMIERES_IDEES);
            return;
          case 'save_result':
            setSauvegarde({ ok: Boolean(data.ok), error: data.error });
            return;
          case 'history':
            setMessages(
              (data.messages as { id?: string; role?: string; content?: string; text?: string; userId?: string; username?: string }[]).flatMap((m, i) => {
                const texte = m?.content ?? m?.text;
                if (typeof texte !== 'string') return [];
                const id = m.id || `hist-${i}`;
                return m.role === 'assistant' || m.username === 'MJ' || !m.userId
                  ? [{ id, auteur: m.role === 'user' ? 'Vous' : 'MJ', texte }]
                  : [{ id, auteur: m.username || '', texte, auteurId: String(m.userId) }];
              }),
            );
            return;
          case 'narration':
          case 'clarification':
            if (data.message && data.userId) ajouter(String(data.username || ''), data.message, String(data.userId));
            if (data.text) ajouter('MJ', data.text);
            if (data.quete?.nom) ajouter('Quête', annonceQuete(data.quete));
            setIdees(Array.isArray(data.suggestions) ? data.suggestions : []);
            return;
          default: // lobby_state, lobby_chat, lobby_start : affaires du salon
        }
      },
    });
    lienRef.current = lien;

    return () => {
      annule = true;
      lien.fermer();
      lienRef.current = null;
    };
  }, [gameId, monId]);

  const idActif = turn?.currentTurnUserId ? String(turn.currentTurnUserId) : null;
  const monTour = Boolean(monId && idActif === monId);
  const mesPa = monId && turn ? turn.paByUser[monId] ?? 0 : 0;
  const paActif = idActif && turn ? turn.paByUser[idActif] ?? 0 : 0;
  const mort = Boolean(etat?.fiche?.mort);
  const peutAgir = monTour && !turn?.busy && mesPa > 0 && statut === 'connecte' && !fin && !mort;
  const nomDe = (id: string) => equipe.find((c) => c.id === id)?.personnage ?? 'un aventurier';

  const envoyerAction = (texte: string) => {
    if (!peutAgir) return;
    if (!lienRef.current?.envoyer({ type: 'action', message: texte })) {
      ajouter('Erreur', 'Connexion perdue : action non envoyée.');
      return;
    }
    setIdees([]);
  };

  const finirTour = () => {
    if (monTour && !turn?.busy) lienRef.current?.envoyer({ type: 'end_turn' });
  };

  const sauvegarder = (nom: string) => {
    setSauvegarde(null);
    if (!lienRef.current?.envoyer({ type: 'save', name: nom })) {
      setSauvegarde({ ok: false, error: 'Connexion perdue : rien n’a été sauvegardé.' });
    }
  };

  if (statut === 'refuse') {
    return (
      <main className="page-jeu page-jeu--refus">
        <h1>Cette table t’est fermée</h1>
        <p>La partie n’existe plus, ou tu n’en fais pas partie.</p>
        <p><Link to="/sauvegardes">Mes sauvegardes</Link> · <Link to="/">Accueil</Link></p>
      </main>
    );
  }

  const scene = etat?.scene;
  const lieuId = scene?.id ?? etat?.location ?? '';
  const lieuNom = scene?.name || 'En chemin…';
  const presents = equipe.filter((c) => c.location === etat?.location);
  const objets = [...(scene?.items ?? []), ...(scene?.objects ?? [])];
  // Avant la première action, le récit s'ouvre sur la description du lieu.
  const recit: LobbyMessage[] = messages.length || !scene?.description
    ? messages.map((m) => (m.auteurId ? { ...m, auteur: m.auteurId === monId ? 'Vous' : nomDe(m.auteurId) } : m))
    : [{ id: 'ouverture', auteur: 'MJ', texte: scene.description }];
  const placeholder = fin
    ? 'L’histoire est terminée.'
    : mort
      ? 'Votre héros est tombé. Ses compagnons continuent.'
      : peutAgir
        ? 'Décrire une action, ou poser une question…'
        : turn?.busy
          ? 'Le maître du jeu réfléchit…'
          : 'En attente de votre tour…';
  const compagnon = fenetre?.type === 'compagnon' ? equipe.find((c) => c.id === fenetre.id) : undefined;

  return (
    <main
      className="page-jeu"
      style={universe ? ({ '--image-fond': `url(${universe.cover})` } as CSSProperties) : undefined}
    >
      {/* Sans cette balise, un téléphone affiche la page en réduction. React la place dans <head>. */}
      <meta name="viewport" content="width=device-width, initial-scale=1" />

      <header className="bandeau-tour">
        <p className="bandeau-tour__nom" aria-live="polite">
          {idActif ? (
            <>
              Tour de <strong>{nomDe(idActif)}</strong>
              {monTour && <span className="bandeau-tour__vous"> (vous)</span>}
            </>
          ) : (
            'En attente du premier tour…'
          )}
        </p>
        <p className="bandeau-tour__pa">
          PA : <strong>{paActif}/{turn?.maxPa ?? '–'}</strong>
          <span className="bandeau-tour__pastilles" aria-hidden="true">
            {Array.from({ length: turn?.maxPa ?? 0 }, (_, i) => (
              <span key={i} className={i < paActif ? 'pastille pastille--pleine' : 'pastille'} />
            ))}
          </span>
        </p>
        <button type="button" className="bandeau-tour__fin" onClick={finirTour} disabled={!monTour || Boolean(turn?.busy) || Boolean(fin)}>
          Finir mon tour
        </button>
        <nav className="bandeau-tour__menu" aria-label="Partie">
          <button type="button" onClick={() => setFenetre({ type: 'quetes' })} disabled={!etat}>Quêtes</button>
          <button type="button" onClick={() => setFenetre({ type: 'fiche' })} disabled={!etat}>Fiche</button>
          <button type="button" onClick={() => { setSauvegarde(null); setFenetre({ type: 'sauver' }); }}>Sauvegarder</button>
        </nav>
        {statut !== 'connecte' && (
          <p className="bandeau-tour__statut" role="status">{libelleStatut[statut]}</p>
        )}
      </header>

      <div className="page-jeu__grille">
        <div className="page-jeu__recit">
          <SceneTheatre lieuId={lieuId} lieuNom={lieuNom} description={scene?.description}>
            <div className="theatre__groupe">
              {presents.map((c) => (
                <Figurine
                  key={c.id}
                  genre="heros"
                  modele={c.classe}
                  nom={c.personnage}
                  detail={c.mort ? 'Tombé' : undefined}
                  actif={c.id === idActif && !fin}
                />
              ))}
            </div>
            <div className="theatre__groupe">
              {scene?.npcs.map((p) => (
                <Figurine key={p.id} genre="pnj" modele={p.name} nom={p.name} detail={p.hostile ? 'Hostile' : undefined} />
              ))}
              {scene?.enemies.map((e, i) => (
                <Figurine key={`${e.id}-${i}`} genre="monstre" modele={`${e.id} ${e.name}`} nom={e.name} vie={{ pv: e.hp, max: e.maxHp }} />
              ))}
            </div>
            <div className="theatre__groupe">
              {objets.slice(0, MAX_OBJETS).map((o, i) => (
                <Figurine key={`${o.id}-${i}`} genre="objet" modele={o.name} nom={o.name} />
              ))}
              {objets.length > MAX_OBJETS && (
                <p className="theatre__reste" title={objets.slice(MAX_OBJETS).map((o) => o.name).join(', ')}>
                  +{objets.length - MAX_OBJETS}
                </p>
              )}
            </div>
          </SceneTheatre>

          <section className="panneau-jeu panneau-jeu--recit">
            <h2 className="panneau-jeu__titre">Fil narratif</h2>
            <ChatBox
              messages={recit}
              onEnvoyer={envoyerAction}
              disabled={!peutAgir}
              placeholder={placeholder}
              longueurMax={500}
              suggestions={idees}
            />
          </section>
        </div>

        <aside className="page-jeu__cote">
          <section className="panneau-jeu">
            <h2 className="panneau-jeu__titre">Mini-map</h2>
            <MiniCarte
              lieuId={lieuId}
              lieuNom={lieuNom}
              sorties={scene?.exits ?? []}
              onAller={peutAgir ? (nom) => envoyerAction(`Je vais vers : ${nom}`) : undefined}
            />
          </section>

          <section className="panneau-jeu">
            <h2 className="panneau-jeu__titre">Compagnons &amp; état</h2>
            <ul className="liste-compagnons">
              {equipe.map((c) => {
                const part = Math.max(0, Math.min(100, (c.hp / Math.max(1, c.maxHp)) * 100));
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      className={`compagnon${c.id === idActif ? ' compagnon--actif' : ''}${c.mort ? ' compagnon--mort' : ''}`}
                      title="Voir la fiche"
                      onClick={() => setFenetre(c.id === monId ? { type: 'fiche' } : { type: 'compagnon', id: c.id })}
                    >
                      <span className="compagnon__nom">{c.personnage}{c.id === monId && ' (vous)'}</span>
                      <span className="compagnon__pv">{c.mort ? 'Tombé' : `${c.hp}/${c.maxHp} PV`}</span>
                      <span className="compagnon__barre" aria-hidden="true">
                        <span className={part <= 30 ? 'compagnon__vie compagnon__vie--basse' : 'compagnon__vie'} style={{ width: `${part}%` }} />
                      </span>
                    </button>
                  </li>
                );
              })}
              {equipe.length === 0 && <li className="panneau-jeu__vide">Personne pour l’instant.</li>}
            </ul>
          </section>

          <section className="panneau-jeu">
            <h2 className="panneau-jeu__titre">Inventaire &amp; équipement</h2>
            <ul className="liste-inventaire">
              {etat?.items.map((objet, i) => (
                <li key={`${objet.id}-${i}`}>
                  <button type="button" onClick={() => setFenetre({ type: 'objet', objet })}>
                    <Illustration genre="objet" modele={objet.name} nom="" asset={objet.asset} />
                    {objet.name}
                  </button>
                </li>
              ))}
              {!etat?.items.length && <li className="panneau-jeu__vide">Ta besace est vide.</li>}
            </ul>
          </section>
        </aside>
      </div>

      {fenetre?.type === 'quetes' && etat && <FenetreQuetes journal={etat.journal} onFermer={() => setFenetre(null)} />}
      {fenetre?.type === 'fiche' && etat && <MaFiche etat={etat} onFermer={() => setFenetre(null)} />}
      {compagnon && (
        <FicheCompagnon
          equipier={compagnon}
          personnage={personnages.find((p) => p.id === compagnon.personnageId)}
          onFermer={() => setFenetre(null)}
        />
      )}
      {fenetre?.type === 'objet' && (
        <FenetreObjet
          objet={fenetre.objet}
          peutAgir={peutAgir}
          onUtiliser={() => { envoyerAction(`J’utilise : ${fenetre.objet.name}`); setFenetre(null); }}
          onFermer={() => setFenetre(null)}
        />
      )}
      {fenetre?.type === 'sauver' && (
        <FenetreSauvegarder
          nomPropose={`${etat?.fiche?.nom ?? hote?.titre ?? 'Partie'}, ${lieuNom}`}
          resultat={sauvegarde}
          estHote={Boolean(monId && hote?.id === monId)}
          onSauvegarder={sauvegarder}
          onFermer={() => setFenetre(null)}
        />
      )}
      {fin && !finLue && <EcranFin fin={fin} monId={monId} onRelire={() => setFinLue(true)} />}
      {fin && finLue && (
        <button type="button" className="page-jeu__fin" onClick={() => setFinLue(false)}>Voir la fin de l’histoire</button>
      )}
    </main>
  );
}

function annonceQuete({ nom, statut, xp }: { nom: string; statut?: string; xp?: number }) {
  if (statut === 'terminee') return `« ${nom} » accomplie${xp ? `, +${xp} XP` : ''}.`;
  if (statut === 'echouee') return `« ${nom} » est perdue.`;
  return `« ${nom} » rejoint votre journal.`;
}
