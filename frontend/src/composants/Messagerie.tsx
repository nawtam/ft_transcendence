import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, LogOut, MessageCircle, Swords, UsersRound, X } from 'lucide-react';
import { envoyerApi, messageErreur, typographier } from '../connexion/api';
import { useJoueur } from '../context/JoueurContext';
import { useSocial, type Conversation, type Joueur } from '../context/SocialContext';
import Avatar from './Avatar';
import ModaleInviter from './ModaleInviter';
import '../css/Messagerie.css';

const LONGUEUR_MAX = 500;

const heure = (date: string) => {
  const d = new Date(date);
  const aujourdhui = d.toDateString() === new Date().toDateString();
  return d.toLocaleString('fr-FR', aujourdhui ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

/** Messages privés et de groupe, dans un volet en bas de l'écran. */
export default function Messagerie({ discret }: { discret: boolean }) {
  const { moi } = useJoueur();
  const { messagerie, ouvrirMessagerie, fermerMessagerie, conversations, amis, nonLus } = useSocial();
  const [creation, setCreation] = useState(false);

  if (!moi) return null;

  if (!messagerie.ouverte) {
    return (
      <button
        type="button"
        className={`messagerie-bouton${discret ? ' messagerie-bouton--discret' : ''}`}
        onClick={() => ouvrirMessagerie()}
        aria-label={nonLus ? `Messages, ${nonLus} non lus` : 'Messages'}
      >
        <MessageCircle size={20} />
        {nonLus > 0 && <span className="messagerie-bouton__compteur">{nonLus > 99 ? '99+' : nonLus}</span>}
      </button>
    );
  }

  const { cible } = messagerie;
  const autre = (c: Conversation) => c.membres.find((m) => m.id !== moi.id);
  const ouverte = !cible
    ? undefined
    : 'conversationId' in cible
      ? conversations.find((c) => c.id === cible.conversationId)
      : conversations.find((c) => c.type === 'prive' && autre(c)?.id === cible.amiId);
  const ami = cible && 'amiId' in cible ? amis.find((a) => a.id === cible.amiId) : undefined;

  return (
    <section className="messagerie" aria-label="Messages">
      {cible && (ouverte || ami) ? (
        <Discussion
          key={ouverte?.id ?? ami?.id}
          conversation={ouverte}
          interlocuteur={ouverte?.type === 'groupe' ? undefined : (ouverte && autre(ouverte)) ?? ami}
          onRetour={() => ouvrirMessagerie(null)}
          onFermer={fermerMessagerie}
        />
      ) : (
        <>
          <header className="messagerie__entete">
            <h2>Messages</h2>
            <button type="button" onClick={() => setCreation(!creation)} aria-expanded={creation} title="Nouveau groupe" aria-label="Nouveau groupe">
              <UsersRound size={17} />
            </button>
            <button type="button" onClick={fermerMessagerie} aria-label="Fermer les messages"><X size={17} /></button>
          </header>
          {creation ? (
            <NouveauGroupe onCree={(id) => { setCreation(false); ouvrirMessagerie({ conversationId: id }); }} />
          ) : (
            <ul className="messagerie__liste">
              {conversations.map((c) => {
                const face = autre(c);
                return (
                  <li key={c.id}>
                    <button type="button" onClick={() => ouvrirMessagerie({ conversationId: c.id })}>
                      {c.type === 'groupe'
                        ? <span className="messagerie__groupe"><UsersRound size={16} /></span>
                        : <Avatar pseudo={face?.pseudo ?? '?'} embleme={face?.avatar} taille={34} />}
                      <span className="messagerie__resume">
                        <strong>{c.type === 'groupe' ? c.titre : face?.pseudo ?? 'Joueur parti'}</strong>
                        <span>{c.dernier ? `${c.dernier.auteurId === moi.id ? 'Toi : ' : ''}${c.dernier.texte}` : 'Aucun message'}</span>
                      </span>
                      {c.nonLus > 0 && <span className="messagerie__nouveaux">{c.nonLus}</span>}
                    </button>
                  </li>
                );
              })}
              {conversations.length === 0 && (
                <li className="messagerie__vide">
                  {amis.length ? 'Choisis un ami pour lui écrire :' : 'Ajoute un ami depuis l’accueil pour commencer à discuter.'}
                </li>
              )}
              {amis.filter((a) => !conversations.some((c) => c.type === 'prive' && autre(c)?.id === a.id)).map((a) => (
                <li key={a.id}>
                  <button type="button" onClick={() => ouvrirMessagerie({ amiId: a.id })}>
                    <Avatar pseudo={a.pseudo} embleme={a.avatar} taille={34} eteint={a.statut === 'hors-ligne'} />
                    <span className="messagerie__resume"><strong>{a.pseudo}</strong><span>Nouvelle discussion</span></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

interface DiscussionProps {
  conversation?: Conversation;
  interlocuteur?: Joueur;
  onRetour: () => void;
  onFermer: () => void;
}

function Discussion({ conversation, interlocuteur, onRetour, onFermer }: DiscussionProps) {
  const { moi } = useJoueur();
  const { messages, amis, ecrire, chargerMessages, marquerLu } = useSocial();
  const [brouillon, setBrouillon] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState('');
  const [plusAncien, setPlusAncien] = useState(true);
  const [inviter, setInviter] = useState(false);
  const listeRef = useRef<HTMLDivElement | null>(null);

  const id = conversation?.id;
  const recus = (id && messages[id]) || [];
  const dernierId = recus.at(-1)?.id;
  const estAmi = interlocuteur ? amis.some((a) => a.id === interlocuteur.id) : true;
  const membres = new Map(conversation?.membres.map((m) => [m.id, m.pseudo]));

  useEffect(() => {
    if (id) chargerMessages(id).catch((err) => setErreur(messageErreur(err)));
  }, [id, chargerMessages]);

  // Nouveau message affiché : on descend, et il compte comme lu.
  useEffect(() => {
    if (listeRef.current) listeRef.current.scrollTop = listeRef.current.scrollHeight;
    if (id && dernierId) marquerLu(id, dernierId);
  }, [id, dernierId, marquerLu]);

  const envoyer = async () => {
    const texte = brouillon.trim();
    if (!texte || enCours) return;
    setErreur('');
    setEnCours(true);
    try {
      await ecrire(id ? { conversationId: id } : { amiId: interlocuteur!.id }, texte);
      setBrouillon('');
    } catch (err) {
      setErreur(messageErreur(err));
    } finally {
      setEnCours(false);
    }
  };

  const ancien = async () => {
    try {
      setPlusAncien(await chargerMessages(id!, recus[0]?.id));
    } catch (err) {
      setErreur(messageErreur(err));
    }
  };

  const quitter = async () => {
    try {
      await envoyerApi(`/conversations/${id}/leave`);
      onRetour();
    } catch (err) {
      setErreur(messageErreur(err));
    }
  };

  return (
    <>
      <header className="messagerie__entete">
        <button type="button" onClick={onRetour} aria-label="Toutes les discussions"><ArrowLeft size={17} /></button>
        <h2 title={conversation?.type === 'groupe' ? [...membres.values()].join(', ') : undefined}>
          {conversation?.type === 'groupe' ? conversation.titre : interlocuteur?.pseudo ?? 'Joueur parti'}
        </h2>
        {interlocuteur && estAmi && (
          <button type="button" onClick={() => setInviter(true)} aria-label={`Inviter ${interlocuteur.pseudo} à jouer`} title="Inviter à jouer"><Swords size={17} /></button>
        )}
        {conversation?.type === 'groupe' && (
          <button type="button" onClick={quitter} aria-label="Quitter le groupe" title="Quitter le groupe"><LogOut size={16} /></button>
        )}
        <button type="button" onClick={onFermer} aria-label="Fermer les messages"><X size={17} /></button>
      </header>

      <div className="messagerie__fil" ref={listeRef} role="log">
        {recus.length >= 30 && plusAncien && (
          <button type="button" className="messagerie__ancien" onClick={ancien}>Messages plus anciens</button>
        )}
        {recus.length === 0 && <p className="messagerie__vide">Écris le premier message.</p>}
        {/* React insère les messages comme du texte : une balise HTML reçue reste une suite de lettres. */}
        {recus.map((m) => {
          const deMoi = m.auteurId === moi?.id;
          return (
            <p key={m.id} className={deMoi ? 'bulle bulle--moi' : 'bulle'}>
              {!deMoi && conversation?.type === 'groupe' && <strong>{membres.get(m.auteurId) ?? 'Ancien membre'}</strong>}
              <span>{m.texte}</span>
              <time dateTime={m.date}>{heure(m.date)}</time>
            </p>
          );
        })}
      </div>

      {erreur && <p className="messagerie__erreur" role="alert">{erreur}</p>}
      {estAmi ? (
        <form className="messagerie__saisie" onSubmit={(event) => { event.preventDefault(); envoyer(); }}>
          <input
            type="text"
            aria-label="Message"
            autoFocus
            maxLength={LONGUEUR_MAX}
            value={brouillon}
            onChange={(event) => setBrouillon(event.target.value)}
            placeholder="Écrire un message…"
          />
          <button type="submit" disabled={enCours || !brouillon.trim()}>Envoyer</button>
        </form>
      ) : (
        <p className="messagerie__vide">Vous n’êtes plus amis : la discussion est en lecture seule.</p>
      )}
      {inviter && interlocuteur && <ModaleInviter ami={interlocuteur} onFermer={() => setInviter(false)} />}
    </>
  );
}

function NouveauGroupe({ onCree }: { onCree: (id: string) => void }) {
  const { amis } = useSocial();
  const [titre, setTitre] = useState('');
  const [choisis, setChoisis] = useState<string[]>([]);
  const [erreur, setErreur] = useState('');

  const creer = async () => {
    setErreur('');
    try {
      const { conversation } = await envoyerApi<{ conversation: Conversation }>('/conversations', { titre: typographier(titre), membres: choisis });
      onCree(conversation.id);
    } catch (err) {
      setErreur(messageErreur(err));
    }
  };

  return (
    <form className="messagerie__creation" onSubmit={(event) => { event.preventDefault(); creer(); }}>
      <label htmlFor="titre-groupe">Nom du groupe</label>
      <input id="titre-groupe" type="text" maxLength={40} value={titre} onChange={(event) => setTitre(event.target.value)} placeholder="La compagnie du Sanglier…" />
      <fieldset>
        <legend>Membres</legend>
        {amis.map((a) => (
          <label key={a.id}>
            <input
              type="checkbox"
              checked={choisis.includes(a.id)}
              onChange={(event) => setChoisis(event.target.checked ? [...choisis, a.id] : choisis.filter((x) => x !== a.id))}
            />
            {a.pseudo}
          </label>
        ))}
        {amis.length === 0 && <p className="messagerie__vide">Il faut au moins un ami pour former un groupe.</p>}
      </fieldset>
      {erreur && <p className="messagerie__erreur" role="alert">{erreur}</p>}
      <button type="submit" disabled={!titre.trim() || !choisis.length}>Créer le groupe</button>
    </form>
  );
}
