import { useEffect, useState } from 'react';
import type { ChangeEvent, FormEvent, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import {
  changerEmail,
  changerMotDePasse,
  changeUsername,
  enregistrerPreferences,
  getPreferences,
  getTitres,
  removeAvatar,
  supprimerCompte,
  uploadAvatar,
} from '../back/compte';
import type { Preferences, Titre } from '../back/types';
import Avatar from '../composants/Avatar';
import Modale from '../composants/Modale';
import { useJoueur, useJoueurConnecte } from '../context/JoueurContext';
import { useSocial } from '../context/SocialContext';
import { useTitrePage } from '../utils/useTitrePage';
import '../css/Parametres.css';

export default function Parametres() {
  useTitrePage('Paramètres');

  return (
    <main className="page-contenu parametres">
      <h1 className="entete-page__titre parametres__titre">Paramètres</h1>
      <AvatarSection />
      <SectionTitre />
      <SectionCompte />
      <SectionPreferences />
      <SectionSuppression />
    </main>
  );
}

function Section({ titre, aide, children }: { titre: string; aide?: string; children: ReactNode }) {
  return (
    <section className="panneau parametres__section">
      <h2 className="panneau__titre">{titre}</h2>
      {aide && <p className="parametres__aide">{aide}</p>}
      {children}
    </section>
  );
}

/* ---------- Avatar ---------- */

function AvatarSection() {
  const joueur = useJoueurConnecte();
  const { myAvatar } = useSocial();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (action: () => Promise<void>) => {
    setError('');
    setSaving(true);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement impossible.');
    } finally {
      setSaving(false);
    }
  };

  const onPick = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    // Cleared so that picking the same file again still triggers a change.
    input.value = '';
    if (file) save(() => uploadAvatar(file));
  };

  return (
    <Section titre="Avatar" aide="Une image JPEG, PNG ou WebP. Elle est recadrée en carré et visible par les autres joueurs.">
      <div className="avatar-picker">
        <Avatar pseudo={joueur.pseudo} image={myAvatar} taille={96} />
        <label className={`bouton avatar-picker__button ${saving ? 'avatar-picker__button--busy' : ''}`}>
          {saving ? 'Enregistrement…' : 'Choisir une image'}
          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={saving} onChange={onPick} />
        </label>
        {myAvatar && (
          <button type="button" className="bouton" disabled={saving} onClick={() => save(removeAvatar)}>
            Retirer
          </button>
        )}
      </div>
      <div role="status">{error && <p className="message-erreur">{error}</p>}</div>
    </Section>
  );
}

/* ---------- Titre ---------- */

function SectionTitre() {
  const joueur = useJoueurConnecte();
  const { changerTitre } = useJoueur();
  const [titres, setTitres] = useState<Titre[]>([]);

  useEffect(() => {
    getTitres(joueur.pseudo).then(setTitres).catch(() => undefined);
  }, [joueur.pseudo]);

  return (
    <Section titre="Titre" aide="Affiché sous ton nom. De nouveaux titres se débloquent avec les succès.">
      <div className="choix-titres" role="radiogroup" aria-label="Titre affiché">
        {titres.map((titre) => (
          <label
            key={titre.id}
            className={`choix-titre ${titre.debloque ? '' : 'choix-titre--verrouille'} ${
              titre.nom === joueur.titre ? 'choix-titre--actif' : ''
            }`}
          >
            <input
              type="radio"
              name="titre"
              checked={titre.nom === joueur.titre}
              disabled={!titre.debloque}
              onChange={() => changerTitre(titre.id)}
            />
            <span>
              <span className="choix-titre__nom">
                {titre.nom}
                {!titre.debloque && <Lock size={14} aria-label="Verrouillé" />}
              </span>
              <span className="choix-titre__condition">{titre.condition}</span>
            </span>
          </label>
        ))}
      </div>
    </Section>
  );
}

/* ---------- Compte ---------- */

interface FormulaireProps {
  bouton: string;
  succes: string;
  desactive: boolean;
  onEnvoyer: () => Promise<void>;
  children: ReactNode;
}

function Formulaire({ bouton, succes, desactive, onEnvoyer, children }: FormulaireProps) {
  const [etat, setEtat] = useState<'repos' | 'envoi' | 'fait'>('repos');
  const [erreur, setErreur] = useState('');

  const envoyer = async (event: FormEvent) => {
    event.preventDefault();
    setErreur('');
    setEtat('envoi');
    try {
      await onEnvoyer();
      setEtat('fait');
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Enregistrement impossible.');
      setEtat('repos');
    }
  };

  return (
    <form className="formulaire" onSubmit={envoyer}>
      {children}
      <div className="formulaire__pied">
        <button type="submit" className="bouton" disabled={desactive || etat === 'envoi'}>
          {bouton}
        </button>
        <div role="status">
          {erreur && <p className="message-erreur">{erreur}</p>}
          {etat === 'fait' && <p className="message-succes">{succes}</p>}
        </div>
      </div>
    </form>
  );
}

interface ChampProps {
  label: string;
  type?: string;
  autoComplete: string;
  valeur: string;
  onChanger: (valeur: string) => void;
  aide?: string;
}

function Champ({ label, type = 'text', autoComplete, valeur, onChanger, aide }: ChampProps) {
  return (
    <div className="champ">
      <label>
        {label}
        <input
          type={type}
          autoComplete={autoComplete}
          value={valeur}
          onChange={(event) => onChanger(event.target.value)}
        />
      </label>
      {aide && <p className="champ__aide">{aide}</p>}
    </div>
  );
}

// Mêmes règles que le service auth (schemas/auth.py).
const PSEUDO_VALIDE = /^[A-Za-z0-9_-]{3,32}$/;
const LONGUEUR_MIN_MDP = 8;

function SectionCompte() {
  const joueur = useJoueurConnecte();
  const { recharger } = useJoueur();
  const [pseudo, setPseudo] = useState(joueur.pseudo);
  const [email, setEmail] = useState(joueur.email);
  const [mdpEmail, setMdpEmail] = useState('');
  const [mdpActuel, setMdpActuel] = useState('');
  const [mdpNouveau, setMdpNouveau] = useState('');
  const [mdpConfirme, setMdpConfirme] = useState('');

  return (
    <Section titre="Compte">
      <Formulaire
        bouton="Changer le pseudo"
        succes="Pseudo modifié."
        desactive={pseudo === joueur.pseudo || !PSEUDO_VALIDE.test(pseudo)}
        onEnvoyer={async () => {
          await changeUsername(pseudo);
          await recharger();
        }}
      >
        <Champ
          label="Pseudo"
          autoComplete="username"
          valeur={pseudo}
          onChanger={setPseudo}
          aide="3 à 32 caractères : lettres sans accent, chiffres, tiret et tiret bas."
        />
      </Formulaire>

      <Formulaire
        bouton="Changer l'email"
        succes="Email modifié."
        desactive={email === joueur.email || !email.includes('@') || !mdpEmail}
        onEnvoyer={async () => {
          await changerEmail(email, mdpEmail);
          setMdpEmail('');
          await recharger();
        }}
      >
        <Champ label="Email" type="email" autoComplete="email" valeur={email} onChanger={setEmail} />
        {email !== joueur.email && (
          <Champ
            label="Mot de passe, pour confirmer"
            type="password"
            autoComplete="current-password"
            valeur={mdpEmail}
            onChanger={setMdpEmail}
          />
        )}
      </Formulaire>

      <Formulaire
        bouton="Changer le mot de passe"
        succes="Mot de passe modifié."
        desactive={!mdpActuel || mdpNouveau.length < LONGUEUR_MIN_MDP || mdpNouveau !== mdpConfirme}
        onEnvoyer={async () => {
          await changerMotDePasse(mdpActuel, mdpNouveau);
          setMdpActuel('');
          setMdpNouveau('');
          setMdpConfirme('');
        }}
      >
        <Champ
          label="Mot de passe actuel"
          type="password"
          autoComplete="current-password"
          valeur={mdpActuel}
          onChanger={setMdpActuel}
        />
        <Champ
          label="Nouveau mot de passe"
          type="password"
          autoComplete="new-password"
          valeur={mdpNouveau}
          onChanger={setMdpNouveau}
          aide={`${LONGUEUR_MIN_MDP} caractères minimum.`}
        />
        <Champ
          label="Nouveau mot de passe, encore une fois"
          type="password"
          autoComplete="new-password"
          valeur={mdpConfirme}
          onChanger={setMdpConfirme}
          aide={
            mdpConfirme && mdpConfirme !== mdpNouveau ? 'Les deux mots de passe sont différents.' : undefined
          }
        />
      </Formulaire>
    </Section>
  );
}

/* ---------- Préférences ---------- */

const REGLAGES: { cle: keyof Preferences; nom: string; aide: string }[] = [
  { cle: 'notifInvitations', nom: 'Invitations à une partie', aide: "Me prévenir quand un joueur m'invite à sa table." },
  { cle: 'notifDemandes', nom: "Demandes d'ami", aide: "Me prévenir quand un joueur veut m'ajouter." },
  { cle: 'notifSucces', nom: 'Succès', aide: 'Me prévenir quand je débloque un succès ou un titre.' },
  { cle: 'afficherPresence', nom: 'Afficher ma présence', aide: 'Mes amis voient si je suis en ligne ou en partie.' },
  { cle: 'invitationsAmisSeulement', nom: 'Invitations des amis seulement', aide: 'Les autres joueurs ne peuvent pas m’inviter.' },
];

function SectionPreferences() {
  const { bloques } = useSocial();
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    getPreferences()
      .then(setPreferences)
      .catch(() => setErreur('Impossible de charger tes préférences.'));
  }, []);

  const basculer = async (cle: keyof Preferences, valeur: boolean) => {
    setErreur('');
    try {
      setPreferences(await enregistrerPreferences({ [cle]: valeur }));
    } catch {
      setErreur("Ce réglage n'a pas pu être enregistré.");
    }
  };

  return (
    <Section titre="Notifications et confidentialité">
      {erreur && <p className="message-erreur">{erreur}</p>}
      {preferences && (
        <div className="reglages">
          {REGLAGES.map(({ cle, nom, aide }) => (
            <label key={cle} className="reglage">
              <span>
                <span className="reglage__nom">{nom}</span>
                <span className="reglage__aide">{aide}</span>
              </span>
              <input
                type="checkbox"
                role="switch"
                className="interrupteur"
                checked={preferences[cle]}
                onChange={(event) => basculer(cle, event.target.checked)}
              />
            </label>
          ))}
        </div>
      )}
      <p className="parametres__aide">
        {bloques.length === 0
          ? "Tu n'as bloqué aucun joueur."
          : `Tu as bloqué ${bloques.length} ${bloques.length > 1 ? 'joueurs' : 'joueur'}.`}{' '}
        <Link to="/amis#bloques">Voir la liste</Link>
      </p>
    </Section>
  );
}

/* ---------- Suppression ---------- */

function SectionSuppression() {
  const { recharger } = useJoueur();
  const [ouverte, setOuverte] = useState(false);
  const [mdp, setMdp] = useState('');
  const [erreur, setErreur] = useState('');

  const fermer = () => {
    setOuverte(false);
    setMdp('');
    setErreur('');
  };

  const supprimer = async (event: FormEvent) => {
    event.preventDefault();
    setErreur('');
    try {
      await supprimerCompte(mdp);
      await recharger();
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Suppression impossible.');
    }
  };

  return (
    <Section titre="Supprimer le compte" aide="Ton nom, tes titres, tes amis et tes messages seront effacés. C'est définitif.">
      <button type="button" className="bouton bouton--danger" onClick={() => setOuverte(true)}>
        Supprimer mon compte
      </button>
      {ouverte && (
        <Modale titre="Supprimer le compte" onFermer={fermer}>
          <form className="formulaire" onSubmit={supprimer}>
            <Champ
              label="Entre ton mot de passe pour confirmer"
              type="password"
              autoComplete="current-password"
              valeur={mdp}
              onChanger={setMdp}
            />
            {erreur && <p className="message-erreur">{erreur}</p>}
            <div className="modale__actions">
              <button type="button" className="bouton" onClick={fermer}>
                Annuler
              </button>
              <button type="submit" className="bouton bouton--danger" disabled={!mdp}>
                Supprimer définitivement
              </button>
            </div>
          </form>
        </Modale>
      )}
    </Section>
  );
}
