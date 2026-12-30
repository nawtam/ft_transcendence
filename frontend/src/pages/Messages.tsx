import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, LogOut, Send, Users } from 'lucide-react';
import { quitterGroupe } from '../back/messages';
import type { Conversation, JoueurPublic, MessagePrive } from '../back/types';
import Avatar from '../composants/Avatar';
import { labelsPresence } from '../composants/LigneJoueur';
import ModaleConfirmation from '../composants/ModaleConfirmation';
import ModaleNouveauGroupe from '../composants/ModaleNouveauGroupe';
import { useJoueurConnecte } from '../context/JoueurContext';
import { useSocial } from '../context/SocialContext';
import { heure, jourRelatif, joursEcoules, dateCourte } from '../utils/dates';
import { useTitrePage } from '../utils/useTitrePage';
import '../css/Messages.css';

const LONGUEUR_MAX = 500;
const AUCUN: MessagePrive[] = [];

const cheminConversation = (c: Conversation) =>
  c.type === 'groupe' ? `/messages/groupe/${c.id}` : `/messages/${c.nom}`;

// /messages/:pseudo pour un ami, /messages/groupe/:groupeId pour un groupe.
export default function Messages() {
  const { pseudo, groupeId } = useParams<{ pseudo: string; groupeId: string }>();
  const navigate = useNavigate();
  const { pret, amis, conversations } = useSocial();
  const [nouveauGroupe, setNouveauGroupe] = useState(false);

  const memeNom = (nom: string) => nom.toLowerCase() === pseudo?.toLowerCase();
  const conversation = conversations.find((c) =>
    c.type === 'groupe' ? c.id === groupeId : memeNom(c.nom),
  );
  // Un ami à qui on n'a encore jamais écrit n'a pas de conversation.
  const ami = amis.find((a) => memeNom(a.pseudo));
  const nom = conversation?.nom ?? ami?.pseudo;
  const ouvert = Boolean(pseudo || groupeId);
  useTitrePage(nom ? `Messages avec ${nom}` : 'Messages');

  const dejaEcrit = new Set(conversations.flatMap((c) => (c.type === 'prive' ? c.membres.map((m) => m.id) : [])));
  const sansConversation = amis.filter((a) => !dejaEcrit.has(a.id));

  return (
    <main className={`page-contenu messagerie ${ouvert ? 'messagerie--fil-ouvert' : ''}`}>
      <div className="entete-page messagerie__entete">
        <h1 className="entete-page__titre">Messages</h1>
        <button type="button" className="bouton" onClick={() => setNouveauGroupe(true)}>
          <Users size={16} />
          Nouveau groupe
        </button>
      </div>

      <div className="panneau messagerie__cadre">
        <nav className="messagerie__liste" aria-label="Conversations">
          {conversations.map((c) => (
            <LigneConversation
              key={c.id}
              conversation={c}
              ami={c.type === 'prive' ? amis.find((a) => a.pseudo === c.nom) : undefined}
              actif={c.id === conversation?.id}
            />
          ))}
          {sansConversation.length > 0 && (
            <>
              <p className="messagerie__separateur">Commencer une conversation</p>
              {sansConversation.map((a) => (
                <Link
                  key={a.id}
                  to={`/messages/${a.pseudo}`}
                  className={`conversation ${a.id === ami?.id ? 'conversation--active' : ''}`}
                  aria-current={a.id === ami?.id ? 'true' : undefined}
                >
                  <Avatar pseudo={a.pseudo} presence={a.presence} />
                  <span className="conversation__corps">
                    <span className="conversation__pseudo">{a.pseudo}</span>
                    <span className="conversation__apercu conversation__ligne">{a.titre}</span>
                  </span>
                </Link>
              ))}
            </>
          )}
          {pret && conversations.length === 0 && amis.length === 0 && (
            <p className="etat-vide">
              Les messages s'échangent entre amis. <Link to="/amis#ajouter">Ajoute quelqu'un</Link> pour commencer.
            </p>
          )}
        </nav>

        {nom ? (
          <FilOuvert key={groupeId ?? nom} nom={nom} conversation={conversation} ami={ami} />
        ) : (
          <div className="messagerie__vide">
            {pret && (
              <p className="etat-vide">
                {groupeId && 'Tu ne fais pas partie de ce groupe.'}
                {pseudo && `Tu n'as pas de conversation avec ${pseudo}.`}
                {!ouvert && 'Choisis une conversation.'}
              </p>
            )}
          </div>
        )}
      </div>

      {nouveauGroupe && (
        <ModaleNouveauGroupe
          onFermer={() => setNouveauGroupe(false)}
          onCree={(id) => {
            setNouveauGroupe(false);
            navigate(`/messages/groupe/${id}`);
          }}
        />
      )}
    </main>
  );
}

interface LigneConversationProps {
  conversation: Conversation;
  ami?: JoueurPublic;
  actif: boolean;
}

function LigneConversation({ conversation, ami, actif }: LigneConversationProps) {
  const { id: monId } = useJoueurConnecte();
  const { nom, type, membres, dernier, nonLus, date } = conversation;
  const groupe = type === 'groupe';

  let apercu = groupe ? `${membres.length} membres` : 'Aucun message';
  if (dernier) {
    const auteur = groupe && membres.find((m) => m.id === dernier.auteurId)?.pseudo;
    if (dernier.auteurId === monId) apercu = `Toi : ${dernier.texte}`;
    else apercu = auteur ? `${auteur} : ${dernier.texte}` : dernier.texte;
  }

  return (
    <Link
      to={cheminConversation(conversation)}
      className={`conversation ${actif ? 'conversation--active' : ''}`}
      aria-current={actif ? 'true' : undefined}
    >
      <Avatar pseudo={nom} groupe={groupe} presence={ami?.presence} />
      <span className="conversation__corps">
        <span className="conversation__ligne">
          <span className="conversation__pseudo">{nom}</span>
          <span className="conversation__date">{joursEcoules(date) === 0 ? heure(date) : dateCourte(date)}</span>
        </span>
        <span className="conversation__ligne">
          <span className={`conversation__apercu ${nonLus > 0 ? 'conversation__apercu--non-lu' : ''}`}>{apercu}</span>
          {nonLus > 0 && <span className="compteur">{nonLus}</span>}
        </span>
      </span>
    </Link>
  );
}

/** false quand l'onglet est caché : un message affiché là n'est pas encore lu. */
function usePageVisible() {
  const [visible, setVisible] = useState(!document.hidden);
  useEffect(() => {
    const surChangement = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', surChangement);
    return () => document.removeEventListener('visibilitychange', surChangement);
  }, []);
  return visible;
}

interface FilOuvertProps {
  nom: string;
  conversation?: Conversation;
  ami?: JoueurPublic;
}

function FilOuvert({ nom, conversation, ami }: FilOuvertProps) {
  const { id: monId } = useJoueurConnecte();
  const navigate = useNavigate();
  const { fils, chargerFil, envoyerMessage, marquerConversationLue } = useSocial();
  const visible = usePageVisible();
  const [brouillon, setBrouillon] = useState('');
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(false);
  const [depart, setDepart] = useState(false);
  const listeRef = useRef<HTMLDivElement>(null);
  // Distance au bas du fil, à garder quand des messages plus anciens s'ajoutent au-dessus
  const basRef = useRef(0);

  const conversationId = conversation?.id;
  const groupe = conversation?.type === 'groupe';
  const fil = conversationId ? fils[conversationId] : undefined;
  const messages = fil?.charge ? fil.messages : AUCUN;
  const dernierId = messages.at(-1)?.id;
  const nonLus = conversation?.nonLus ?? 0;
  const aCharger = Boolean(conversationId) && !fil?.charge;

  useEffect(() => {
    if (!conversationId || !aCharger) return;
    chargerFil(conversationId).catch(() => setErreur('Impossible de charger les messages.'));
  }, [conversationId, aCharger, chargerFil]);

  useEffect(() => {
    if (visible && conversationId && nonLus > 0 && dernierId) marquerConversationLue(conversationId, dernierId);
  }, [visible, conversationId, nonLus, dernierId, marquerConversationLue]);

  useLayoutEffect(() => {
    const liste = listeRef.current;
    if (liste) liste.scrollTop = liste.scrollHeight - basRef.current;
    basRef.current = 0;
  }, [messages]);

  const voirAvant = async () => {
    const liste = listeRef.current;
    if (!conversationId || !liste) return;
    setErreur('');
    setChargement(true);
    basRef.current = liste.scrollHeight - liste.scrollTop;
    try {
      await chargerFil(conversationId, messages[0].id);
    } catch {
      setErreur('Impossible de charger les messages précédents.');
    } finally {
      setChargement(false);
    }
  };

  const envoyer = async (event: FormEvent) => {
    event.preventDefault();
    const texte = brouillon.trim();
    if (!texte || (!conversationId && !ami)) return;
    setErreur('');
    setBrouillon('');
    try {
      await envoyerMessage(conversationId ? { conversationId } : { to: ami!.id }, texte);
    } catch (err) {
      // Le texte revient dans le champ pour ne pas être perdu, sauf si la suite est déjà écrite.
      setBrouillon((actuel) => actuel || texte);
      setErreur(err instanceof Error ? err.message : 'Envoi impossible.');
    }
  };

  return (
    <section className="fil" aria-label={groupe ? `Groupe ${nom}` : `Conversation avec ${nom}`}>
      <header className="fil__entete">
        <Link to="/messages" className="bouton-icone fil__retour" aria-label="Retour aux conversations">
          <ArrowLeft size={20} />
        </Link>
        <Avatar pseudo={nom} groupe={groupe} presence={ami?.presence} />
        <div className="fil__qui">
          {groupe ? (
            <span className="ligne-joueur__pseudo">{nom}</span>
          ) : (
            <Link to={`/profil/${nom}`} className="ligne-joueur__pseudo">
              {nom}
            </Link>
          )}
          <p className="ligne-joueur__detail">
            {groupe && conversation.membres.map((m) => (m.id === monId ? 'toi' : m.pseudo)).join(', ')}
            {ami && (
              <>
                <em>{ami.titre}</em> · {labelsPresence[ami.presence]}
              </>
            )}
          </p>
        </div>
        {groupe && (
          <button
            type="button"
            className="bouton-icone bouton-icone--danger"
            aria-label="Quitter le groupe"
            title="Quitter le groupe"
            onClick={() => setDepart(true)}
          >
            <LogOut size={18} />
          </button>
        )}
      </header>

      <div className="fil__messages" ref={listeRef} aria-live="polite">
        {!aCharger && messages.length === 0 && (
          <p className="etat-vide">{groupe ? 'Écris le premier message du groupe.' : `Écris le premier message à ${nom}.`}</p>
        )}
        {fil?.charge && !fil.complet && (
          <button type="button" className="bouton fil__avant" onClick={voirAvant} disabled={chargement}>
            Messages précédents
          </button>
        )}
        {messages.map((message, index) => {
          const precedent = messages[index - 1];
          const jour = jourRelatif(message.envoyeLe);
          const nouveauJour = !precedent || jourRelatif(precedent.envoyeLe) !== jour;
          const deMoi = message.auteurId === monId;
          return (
            <Fragment key={message.id}>
              {nouveauJour && <p className="fil__jour">{jour}</p>}
              {groupe && !deMoi && (nouveauJour || precedent.auteurId !== message.auteurId) && (
                <p className="fil__auteur">{message.auteur}</p>
              )}
              <div className={`bulle ${deMoi ? 'bulle--moi' : ''}`}>
                <p className="bulle__texte">{message.texte}</p>
                <time className="bulle__heure" dateTime={message.envoyeLe}>
                  {heure(message.envoyeLe)}
                </time>
              </div>
            </Fragment>
          );
        })}
      </div>

      {erreur && (
        <p className="message-erreur fil__erreur" role="alert">
          {erreur}
        </p>
      )}
      {groupe || ami ? (
        <form className="fil__saisie" onSubmit={envoyer}>
          <input
            className="saisie"
            type="text"
            aria-label={groupe ? `Message au groupe ${nom}` : `Message pour ${nom}`}
            placeholder={`Écrire à ${nom}…`}
            autoComplete="off"
            maxLength={LONGUEUR_MAX}
            value={brouillon}
            onChange={(event) => setBrouillon(event.target.value)}
          />
          <button type="submit" className="bouton bouton--plein" disabled={!brouillon.trim()} aria-label="Envoyer">
            <Send size={17} />
          </button>
        </form>
      ) : (
        <p className="fil__ferme">Vous n'êtes plus amis : tu ne peux plus écrire à {nom}.</p>
      )}

      {depart && conversationId && (
        <ModaleConfirmation
          titre="Quitter le groupe"
          action="Quitter"
          onConfirmer={async () => {
            await quitterGroupe(conversationId);
            navigate('/messages');
          }}
          onFermer={() => setDepart(false)}
        >
          Tu ne recevras plus les messages de « {nom} », et tu ne verras plus les anciens.
        </ModaleConfirmation>
      )}
    </section>
  );
}
