import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  STATS,
  carteMedievale,
  chargerSauvegarde,
  duree,
  effetsDe,
  listerSauvegardes,
  messageErreur,
} from '../../connexion/partie';
import type {
  Equipier,
  EtatJoueur,
  FinPartie,
  Journal,
  Objet,
  Personnage,
  Sauvegarde,
  Scene,
} from '../../connexion/partie';
import Modale from '../Modale';
import { Illustration } from './Dessins';

// Mini-carte, fenêtres (fiche, objet, quêtes, sauvegardes) et écran de fin.

interface MiniCarteProps {
  lieuId: string;
  lieuNom: string;
  sorties: Scene['exits'];
  /** Cliquer sur un lieu voisin revient à demander d'y aller. */
  onAller?: (nom: string) => void;
}

export function MiniCarte({ lieuId, lieuNom, sorties, onAller }: MiniCarteProps) {
  const surLaCarte = carteMedievale.some((c) => c.id === lieuId);
  const horsCarte = sorties.filter((s) => !carteMedievale.some((c) => c.id === s.id));

  return (
    <>
      <ol className="mini-carte">
        {carteMedievale.map((c) => {
          const ici = c.id === lieuId;
          const sortie = sorties.find((s) => s.id === c.id);
          const etat = ici
            ? ' mini-carte__case--ici'
            : sortie
              ? sortie.open
                ? ' mini-carte__case--accessible'
                : ' mini-carte__case--fermee'
              : '';
          const titre = ici ? 'Vous êtes ici' : sortie ? (sortie.open ? 'Accessible d’ici' : sortie.reason) : undefined;
          return (
            <li
              key={c.id}
              className={`mini-carte__case${etat}`}
              aria-current={ici ? 'location' : undefined}
              title={titre}
            >
              {sortie?.open && !ici && onAller ? (
                <button type="button" onClick={() => onAller(sortie.name)}>
                  {c.nom}
                </button>
              ) : (
                c.nom
              )}
            </li>
          );
        })}
      </ol>
      {lieuId && !surLaCarte && <p className="mini-carte__hors">Hors carte : {lieuNom}</p>}
      {horsCarte.length > 0 && (
        <p className="mini-carte__hors">
          Aussi : {horsCarte.map((s) => `${s.name}${s.open ? '' : ' (fermé)'}`).join(', ')}
        </p>
      )}
    </>
  );
}

/** Portrait, histoire et pouvoir du héros choisi, tirés de sa fiche. */
function PresentationHeros({ personnage }: { personnage: Personnage }) {
  return (
    <article className="presentation-heros">
      <Illustration
        className="presentation-heros__portrait"
        genre="heros"
        modele={personnage.classe}
        nom={personnage.nom}
        asset={personnage.asset}
      />
      <div>
        <h3>
          {personnage.nom} <small>{personnage.classe}</small>
        </h3>
        <p>{personnage.description}</p>
        <p className="presentation-heros__histoire">{personnage.histoire}</p>
        <p>
          <strong>{personnage.capacite.nom}.</strong> {personnage.capacite.description}
        </p>
      </div>
    </article>
  );
}

/** Sa propre fiche : tout ce qui compte pour jouer. */
export function MaFiche({ etat, onFermer }: { etat: EtatJoueur; onFermer: () => void }) {
  const { fiche } = etat;
  return (
    <Modale titre="Feuille de personnage" onFermer={onFermer}>
      <div className="fenetre-large">
        <article className="presentation-heros">
          <Illustration
            className="presentation-heros__portrait"
            genre="heros"
            modele={fiche.classe}
            nom={fiche.nom}
            asset={fiche.asset}
          />
          <div>
            <h3>
              {fiche.nom} <small>{fiche.classe}</small>
            </h3>
            <p>{fiche.description}</p>
            <p className="presentation-heros__histoire">{fiche.histoire}</p>
          </div>
        </article>
        <dl className="fiche__valeurs">
          <div>
            <dt>Points de vie</dt>
            <dd>
              {etat.hp}/{etat.maxHp}
            </dd>
          </div>
          {STATS.map(({ cle, nom }) => (
            <div key={cle}>
              <dt>{nom}</dt>
              <dd>{fiche.stats[cle]}</dd>
            </div>
          ))}
          <div>
            <dt>Attaque</dt>
            <dd>
              {fiche.attaque} <small>{fiche.arme}</small>
            </dd>
          </div>
          <div>
            <dt>Défense</dt>
            <dd>{fiche.defense}</dd>
          </div>
          <div>
            <dt>Expérience gagnée</dt>
            <dd>{fiche.xp}</dd>
          </div>
        </dl>
        {fiche.capacite && (
          <p className="modale__texte">
            <strong>{fiche.capacite.nom}.</strong> {fiche.capacite.description}{' '}
            <em>
              {fiche.capacite.attente > 0
                ? `De nouveau prête dans ${fiche.capacite.attente} tour${fiche.capacite.attente > 1 ? 's' : ''}.`
                : 'Prête : dis « j’utilise ma capacité ».'}
            </em>
          </p>
        )}
        {fiche.effets.length > 0 && <p className="modale__texte">En ce moment : {fiche.effets.join(', ')}.</p>}
        {fiche.mort && (
          <p className="modale__texte">
            {fiche.mort.cause}, {fiche.mort.lieu}.
          </p>
        )}
      </div>
    </Modale>
  );
}

/** Fiche d'un compagnon : son héros, où il est et dans quel état. */
export function FicheCompagnon({
  equipier,
  personnage,
  onFermer,
}: {
  equipier: Equipier;
  personnage?: Personnage;
  onFermer: () => void;
}) {
  return (
    <Modale titre={equipier.personnage} onFermer={onFermer}>
      <div className="fenetre-large">
        {personnage && <PresentationHeros personnage={personnage} />}
        <dl className="fiche__valeurs">
          <div>
            <dt>Joueur</dt>
            <dd>{equipier.username}</dd>
          </div>
          <div>
            <dt>Points de vie</dt>
            <dd>{equipier.mort ? 'Tombé au combat' : `${equipier.hp}/${equipier.maxHp}`}</dd>
          </div>
          <div>
            <dt>Lieu</dt>
            <dd>{equipier.lieu}</dd>
          </div>
          <div>
            <dt>Expérience gagnée</dt>
            <dd>{equipier.xp}</dd>
          </div>
        </dl>
      </div>
    </Modale>
  );
}

interface FenetreObjetProps {
  objet: Objet;
  peutAgir: boolean;
  onUtiliser: () => void;
  onFermer: () => void;
}

export function FenetreObjet({ objet, peutAgir, onUtiliser, onFermer }: FenetreObjetProps) {
  const effets = effetsDe(objet);
  return (
    <Modale titre={objet.name} onFermer={onFermer}>
      <div className="fiche-objet">
        <Illustration genre="objet" modele={objet.name} nom={objet.name} asset={objet.asset} />
        <div>
          <p>{objet.description}</p>
          {effets.length > 0 && <p className="fiche-objet__effets">{effets.join(', ')}</p>}
        </div>
      </div>
      {objet.usable && (
        <button type="button" className="modale__valider" onClick={onUtiliser} disabled={!peutAgir}>
          {peutAgir ? 'Utiliser (1 PA)' : 'Attends ton tour pour l’utiliser'}
        </button>
      )}
    </Modale>
  );
}

const STATUTS: Record<string, string> = { active: 'En cours', terminee: 'Accomplie', echouee: 'Perdue' };

export function FenetreQuetes({ journal, onFermer }: { journal: Journal; onFermer: () => void }) {
  const { objectif, quetes } = journal;
  return (
    <Modale titre="Journal de quêtes" onFermer={onFermer}>
      <div className="fenetre-large">
        {objectif && (
          <section className="journal">
            <h3>
              {objectif.nom} <small>{objectif.xp} XP</small>
            </h3>
            <p>{objectif.description}</p>
            <ol>
              {objectif.etapes.map((e) => (
                <li key={e.texte} className={e.faite ? 'journal__etape journal__etape--faite' : 'journal__etape'}>
                  <span>
                    {e.texte}
                    {e.facultatif && ' (facultatif)'}
                  </span>
                  {!e.faite && e.indices && <small>{e.indices}</small>}
                </li>
              ))}
            </ol>
          </section>
        )}
        {quetes.map((q) => (
          <section key={q.id} className="journal">
            <h3>
              {q.nom}{' '}
              <small>
                {STATUTS[q.statut] ?? q.statut} · {q.xp} XP
              </small>
            </h3>
            <ol>
              {q.etapes.map((e) => (
                <li key={e.texte} className={e.faite ? 'journal__etape journal__etape--faite' : 'journal__etape'}>
                  <span>{e.texte}</span>
                </li>
              ))}
            </ol>
          </section>
        ))}
        {quetes.length === 0 && (
          <p className="journal__vide">
            Aucune quête annexe. Les habitants du royaume ont pourtant des choses à te demander.
          </p>
        )}
      </div>
    </Modale>
  );
}

interface FenetreSauvegarderProps {
  nomPropose: string;
  /** Réponse du serveur à la dernière demande, ou null. */
  resultat: { ok: boolean; error?: string } | null;
  estHote: boolean;
  gameId: string;
  /** Partie finie : on peut encore reprendre, plus sauvegarder. */
  terminee: boolean;
  onSauvegarder: (nom: string) => void;
  onFermer: () => void;
}

export function FenetreSauvegarder({
  nomPropose,
  resultat,
  estHote,
  gameId,
  terminee,
  onSauvegarder,
  onFermer,
}: FenetreSauvegarderProps) {
  const [nom, setNom] = useState(nomPropose);
  const [liste, setListe] = useState<Sauvegarde[]>([]);
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);

  // Relue après chaque nouvelle sauvegarde.
  useEffect(() => {
    if (!estHote) return;
    let annule = false;
    listerSauvegardes(gameId)
      .then((lues) => !annule && setListe(lues))
      .catch((err) => !annule && setErreur(messageErreur(err)));
    return () => {
      annule = true;
    };
  }, [estHote, gameId, resultat]);

  const reprendre = async (id: string) => {
    setErreur('');
    setEnCours(true);
    try {
      await chargerSauvegarde(id);
      onFermer();
    } catch (err) {
      setErreur(messageErreur(err));
      setEnCours(false);
    }
  };

  return (
    <Modale titre="Sauvegarder" onFermer={onFermer}>
      <p className="modale__texte">
        La partie se sauvegarde toute seule à chaque tour.{' '}
        {estHote
          ? 'Tu peux aussi garder ce moment précis pour y revenir plus tard.'
          : 'Seul l’hôte peut garder un moment précis : en équipe, les sauvegardes lui appartiennent.'}
      </p>
      {estHote && !terminee && !resultat?.ok && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSauvegarder(nom.trim());
          }}
        >
          <div className="modale__champ">
            <label htmlFor="nom-de-sauvegarde">Nom de la sauvegarde</label>
            <input
              id="nom-de-sauvegarde"
              type="text"
              maxLength={60}
              value={nom}
              onChange={(event) => setNom(event.target.value)}
            />
          </div>
          {resultat?.error && (
            <p className="modale__erreur" role="alert">
              {resultat.error}
            </p>
          )}
          <button type="submit" className="modale__valider" disabled={!nom.trim()}>
            Sauvegarder
          </button>
        </form>
      )}
      {resultat?.ok && (
        <p className="modale__texte" role="status">
          C’est noté. Tu peux y revenir depuis cette fenêtre.
        </p>
      )}
      {erreur && (
        <p className="message-erreur" role="alert">
          {erreur}
        </p>
      )}
      {liste.length > 0 && (
        <section className="sauvegardes-partie">
          <h3>Reprendre cette partie</h3>
          <ul>
            {liste.map((s) => (
              <li key={s.id}>
                <span>
                  {s.nom}
                  <small>
                    {s.type === 'auto' ? 'Automatique' : 'Manuelle'}, tour {s.resume.tour}, {s.resume.lieu},{' '}
                    {s.resume.pv}/{s.resume.pvMax} PV
                  </small>
                </span>
                <button type="button" className="bouton" disabled={enCours} onClick={() => reprendre(s.id)}>
                  Reprendre
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="fenetre-sauver__quitter">
        <Link to="/">Quitter la partie et revenir à l’accueil</Link>
      </p>
    </Modale>
  );
}

/** Fin de partie : le texte vient de la quête principale de la base. */
export function EcranFin({
  fin,
  monId,
  onRelire,
  onReprendre,
}: {
  fin: FinPartie;
  monId: string | null;
  onRelire: () => void;
  onReprendre?: () => void;
}) {
  const gagne = fin.resultat === 'victoire' && (!monId || fin.gagnants.includes(monId));
  return (
    <div
      className={`ecran-fin ecran-fin--${gagne ? 'victoire' : 'defaite'}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="titre-fin"
    >
      <div className="ecran-fin__page">
        <h2 id="titre-fin">{gagne ? 'Victoire' : 'Défaite'}</h2>
        <p className="ecran-fin__texte">{fin.texte}</p>
        {fin.cause && fin.joueurs.length > 1 && <p className="ecran-fin__cause">{fin.cause}.</p>}

        <ul className="ecran-fin__joueurs">
          {fin.joueurs.map((j) => (
            <li key={j.id}>
              <strong>{j.personnage}</strong> <span>{j.username}</span>
              <span>
                {!j.mort
                  ? 'A survécu'
                  : j.mort.cause.includes(j.mort.lieu)
                    ? j.mort.cause
                    : `${j.mort.cause}, ${j.mort.lieu}`}
              </span>
              <span className="ecran-fin__xp">+{j.xp} XP</span>
            </li>
          ))}
        </ul>
        <p>
          {fin.tours} tour{fin.tours > 1 ? 's' : ''}, {duree(fin.secondes)} de jeu
          {fin.quetes.length > 0 && <>. Quêtes accomplies : {fin.quetes.join(', ')}</>}.
        </p>

        <div className="ecran-fin__actions">
          <Link to="/">Retour aux univers</Link>
          {onReprendre && (
            <button type="button" onClick={onReprendre}>
              Reprendre une sauvegarde
            </button>
          )}
          <button type="button" onClick={onRelire}>
            Relire le récit
          </button>
        </div>
      </div>
    </div>
  );
}