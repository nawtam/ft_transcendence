import { Fragment, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Send } from 'lucide-react';
import type { JoueurPublic, MessagePrive } from '../back/types';
import Avatar from '../composants/Avatar';
import { labelsPresence } from '../composants/LigneJoueur';
import { useSocial } from '../context/SocialContext';
import { heure, jourRelatif, joursEcoules, dateCourte } from '../utils/dates';
import { useTitrePage } from '../utils/useTitrePage';
import '../css/Messages.css';

const LONGUEUR_MAX = 500;

export default function Messages() {
  const { pseudo } = useParams<{ pseudo: string }>();
  const { pret, amis, conversations } = useSocial();
  useTitrePage(pseudo ? `Messages avec ${pseudo}` : 'Messages');

  const memePseudo = (j: JoueurPublic) => j.pseudo.toLowerCase() === pseudo?.toLowerCase();
  const conversation = conversations.find((c) => memePseudo(c.joueur));
  // Un ami à qui on n'a encore jamais écrit n'a pas de conversation.
  const interlocuteur = conversation?.joueur ?? amis.find(memePseudo);
  const sansConversation = amis.filter((ami) => !conversations.some((c) => c.joueur.id === ami.id));

  return (
    <main className={`page-contenu messagerie ${pseudo ? 'messagerie--fil-ouvert' : ''}`}>
      <h1 className="entete-page__titre messagerie__titre">Messages</h1>

      <div className="panneau messagerie__cadre">
        <nav className="messagerie__liste" aria-label="Conversations">
          {conversations.map((c) => (
            <LigneConversation
              key={c.joueur.id}
              joueur={c.joueur}
              dernier={c.messages.at(-1)}
              nonLus={c.nonLus}
              actif={c.joueur.id === interlocuteur?.id}
            />
          ))}
          {sansConversation.length > 0 && (
            <>
              <p className="messagerie__separateur">Commencer une conversation</p>
              {sansConversation.map((ami) => (
                <LigneConversation key={ami.id} joueur={ami} nonLus={0} actif={ami.id === interlocuteur?.id} />
              ))}
            </>
          )}
          {pret && conversations.length === 0 && amis.length === 0 && (
            <p className="etat-vide">
              Les messages s'échangent entre amis. <Link to="/amis#ajouter">Ajoute quelqu'un</Link> pour commencer.
            </p>
          )}
        </nav>

        {interlocuteur ? (
          <Fil
            key={interlocuteur.id}
            joueur={interlocuteur}
            messages={conversation?.messages ?? []}
            nonLus={conversation?.nonLus ?? 0}
            peutEcrire={amis.some((ami) => ami.id === interlocuteur.id)}
          />
        ) : (
          <div className="messagerie__vide">
            {pret && (
              <p className="etat-vide">
                {pseudo ? `Tu n'as pas de conversation avec ${pseudo}.` : 'Choisis une conversation.'}
              </p>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

interface LigneConversationProps {
  joueur: JoueurPublic;
  dernier?: MessagePrive;
  nonLus: number;
  actif: boolean;
}

function LigneConversation({ joueur, dernier, nonLus, actif }: LigneConversationProps) {
  return (
    <Link
      to={`/messages/${joueur.pseudo}`}
      className={`conversation ${actif ? 'conversation--active' : ''}`}
      aria-current={actif ? 'true' : undefined}
    >
      <Avatar pseudo={joueur.pseudo} presence={joueur.presence} />
      <span className="conversation__corps">
        <span className="conversation__ligne">
          <span className="conversation__pseudo">{joueur.pseudo}</span>
          {dernier && (
            <span className="conversation__date">
              {joursEcoules(dernier.envoyeLe) === 0 ? heure(dernier.envoyeLe) : dateCourte(dernier.envoyeLe)}
            </span>
          )}
        </span>
        <span className="conversation__ligne">
          <span className={`conversation__apercu ${nonLus > 0 ? 'conversation__apercu--non-lu' : ''}`}>
            {dernier ? `${dernier.deMoi ? 'Toi : ' : ''}${dernier.texte}` : joueur.titre}
          </span>
          {nonLus > 0 && <span className="compteur">{nonLus}</span>}
        </span>
      </span>
    </Link>
  );
}

interface FilProps {
  joueur: JoueurPublic;
  messages: MessagePrive[];
  nonLus: number;
  peutEcrire: boolean;
}

function Fil({ joueur, messages, nonLus, peutEcrire }: FilProps) {
  const { envoyerMessage, marquerConversationLue } = useSocial();
  const [brouillon, setBrouillon] = useState('');
  const [erreur, setErreur] = useState('');
  const listeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (nonLus > 0) marquerConversationLue(joueur.pseudo);
  }, [nonLus, joueur.pseudo, marquerConversationLue]);

  useEffect(() => {
    listeRef.current?.scrollTo({ top: listeRef.current.scrollHeight });
  }, [messages.length]);

  const envoyer = async (event: FormEvent) => {
    event.preventDefault();
    const texte = brouillon.trim();
    if (!texte) return;
    setErreur('');
    setBrouillon('');
    try {
      await envoyerMessage(joueur.pseudo, texte);
    } catch (err) {
      // Le texte revient dans le champ pour ne pas être perdu.
      setBrouillon(texte);
      setErreur(err instanceof Error ? err.message : 'Envoi impossible.');
    }
  };

  return (
    <section className="fil" aria-label={`Conversation avec ${joueur.pseudo}`}>
      <header className="fil__entete">
        <Link to="/messages" className="bouton-icone fil__retour" aria-label="Retour aux conversations">
          <ArrowLeft size={20} />
        </Link>
        <Avatar pseudo={joueur.pseudo} presence={joueur.presence} />
        <div>
          <Link to={`/profil/${joueur.pseudo}`} className="ligne-joueur__pseudo">
            {joueur.pseudo}
          </Link>
          <p className="ligne-joueur__detail">
            <em>{joueur.titre}</em> · {labelsPresence[joueur.presence]}
          </p>
        </div>
      </header>

      <div className="fil__messages" ref={listeRef} aria-live="polite">
        {messages.length === 0 && <p className="etat-vide">Écris le premier message à {joueur.pseudo}.</p>}
        {messages.map((message, index) => {
          const jour = jourRelatif(message.envoyeLe);
          const nouveauJour = index === 0 || jourRelatif(messages[index - 1].envoyeLe) !== jour;
          return (
            <Fragment key={message.id}>
              {nouveauJour && <p className="fil__jour">{jour}</p>}
              <div className={`bulle ${message.deMoi ? 'bulle--moi' : ''}`}>
                <p className="bulle__texte">{message.texte}</p>
                <time className="bulle__heure" dateTime={message.envoyeLe}>
                  {heure(message.envoyeLe)}
                </time>
              </div>
            </Fragment>
          );
        })}
      </div>

      {erreur && <p className="message-erreur fil__erreur">{erreur}</p>}
      {peutEcrire ? (
        <form className="fil__saisie" onSubmit={envoyer}>
          <input
            className="saisie"
            type="text"
            aria-label={`Message pour ${joueur.pseudo}`}
            placeholder={`Écrire à ${joueur.pseudo}…`}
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
        <p className="fil__ferme">Vous n'êtes plus amis : tu ne peux plus écrire à {joueur.pseudo}.</p>
      )}
    </section>
  );
}
