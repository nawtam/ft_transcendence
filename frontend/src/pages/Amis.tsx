import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Ban, Mail, UserMinus, UserPlus } from 'lucide-react';
import { chercherJoueurs } from '../back/amis';
import type { JoueurPublic } from '../back/types';
import LigneJoueur from '../composants/LigneJoueur';
import ModaleConfirmation from '../composants/ModaleConfirmation';
import Onglets from '../composants/Onglets';
import { useJoueurConnecte } from '../context/JoueurContext';
import { useSocial } from '../context/SocialContext';
import { tempsRelatif } from '../utils/dates';
import { useTitrePage } from '../utils/useTitrePage';
import '../css/Amis.css';

type Onglet = 'tous' | 'en-ligne' | 'demandes' | 'bloques';

const ORDRE = { 'en-ligne': 0, 'en-partie': 1, 'hors-ligne': 2 };

export default function Amis() {
  useTitrePage('Amis');
  const social = useSocial();
  const { pret, amis, demandes, bloques } = social;
  // /amis#bloques, depuis les paramètres
  const [onglet, setOnglet] = useState<Onglet>(useLocation().hash === '#bloques' ? 'bloques' : 'tous');
  const [aConfirmer, setAConfirmer] = useState<{ action: 'retirer' | 'bloquer'; ami: JoueurPublic } | null>(null);

  const recues = demandes.filter((d) => d.sens === 'recue');
  const envoyees = demandes.filter((d) => d.sens === 'envoyee');
  const connectes = amis.filter((ami) => ami.presence !== 'hors-ligne');
  const affiches = [...(onglet === 'en-ligne' ? connectes : amis)].sort(
    (a, b) => ORDRE[a.presence] - ORDRE[b.presence] || a.pseudo.localeCompare(b.pseudo),
  );

  return (
    <main className="page-contenu">
      <div className="entete-page">
        <h1 className="entete-page__titre">Amis</h1>
        <AjouterAmi />
      </div>

      <section className="panneau">
        <Onglets<Onglet>
          label="Liste d'amis"
          actif={onglet}
          onChanger={setOnglet}
          onglets={[
            { valeur: 'tous', label: <>Tous <span className="onglets__compte">{amis.length}</span></> },
            { valeur: 'en-ligne', label: <>En ligne <span className="onglets__compte">{connectes.length}</span></> },
            { valeur: 'demandes', label: <>Demandes {recues.length > 0 && <span className="compteur">{recues.length}</span>}</> },
            { valeur: 'bloques', label: 'Bloqués' },
          ]}
        />

        {(onglet === 'tous' || onglet === 'en-ligne') &&
          (affiches.length > 0 ? (
            <ul className="liste-joueurs">
              {affiches.map((ami) => (
                <LigneJoueur key={ami.id} joueur={ami}>
                  <Link to={`/messages/${ami.pseudo}`} className="bouton-icone" aria-label={`Écrire à ${ami.pseudo}`} title="Écrire">
                    <Mail size={18} />
                  </Link>
                  <button
                    type="button"
                    className="bouton-icone"
                    aria-label={`Retirer ${ami.pseudo} de tes amis`}
                    title="Retirer"
                    onClick={() => setAConfirmer({ action: 'retirer', ami })}
                  >
                    <UserMinus size={18} />
                  </button>
                  <button
                    type="button"
                    className="bouton-icone bouton-icone--danger"
                    aria-label={`Bloquer ${ami.pseudo}`}
                    title="Bloquer"
                    onClick={() => setAConfirmer({ action: 'bloquer', ami })}
                  >
                    <Ban size={18} />
                  </button>
                </LigneJoueur>
              ))}
            </ul>
          ) : (
            pret && (
              <p className="etat-vide">
                {onglet === 'en-ligne'
                  ? "Aucun ami n'est en ligne."
                  : "Ta liste est vide. Ajoute quelqu'un avec son pseudo."}
              </p>
            )
          ))}

        {onglet === 'demandes' && (
          <>
            {recues.length > 0 && <h2 className="amis__sous-titre">Reçues</h2>}
            <ul className="liste-joueurs">
              {recues.map((d) => (
                <LigneJoueur key={d.id} joueur={d.joueur} masquerPresence boutonsLarges detail={`Reçue ${tempsRelatif(d.creeLe)}`}>
                  <button type="button" className="bouton" onClick={() => social.accepterDemande(d.id)}>
                    Accepter
                  </button>
                  <button type="button" className="bouton bouton--danger" onClick={() => social.supprimerDemande(d.id)}>
                    Refuser
                  </button>
                </LigneJoueur>
              ))}
            </ul>
            {envoyees.length > 0 && <h2 className="amis__sous-titre">Envoyées</h2>}
            <ul className="liste-joueurs">
              {envoyees.map((d) => (
                <LigneJoueur key={d.id} joueur={d.joueur} masquerPresence boutonsLarges detail={`Envoyée ${tempsRelatif(d.creeLe)}`}>
                  <button type="button" className="bouton" onClick={() => social.supprimerDemande(d.id)}>
                    Annuler la demande
                  </button>
                </LigneJoueur>
              ))}
            </ul>
            {demandes.length === 0 && <p className="etat-vide">Aucune demande en attente.</p>}
          </>
        )}

        {onglet === 'bloques' &&
          (bloques.length > 0 ? (
            <ul className="liste-joueurs">
              {bloques.map((joueur) => (
                <LigneJoueur key={joueur.id} joueur={joueur} masquerPresence boutonsLarges detail="Ne peut ni t'écrire ni t'inviter">
                  <button type="button" className="bouton" onClick={() => social.debloquerJoueur(joueur.id)}>
                    Débloquer
                  </button>
                </LigneJoueur>
              ))}
            </ul>
          ) : (
            <p className="etat-vide">Tu n'as bloqué personne.</p>
          ))}
      </section>

      {aConfirmer?.action === 'retirer' && (
        <ModaleConfirmation
          titre="Retirer un ami"
          action="Retirer"
          onConfirmer={() => social.retirerAmi(aConfirmer.ami.id)}
          onFermer={() => setAConfirmer(null)}
        >
          {aConfirmer.ami.pseudo} ne sera plus dans ta liste. Il faudra une nouvelle demande pour redevenir amis.
        </ModaleConfirmation>
      )}
      {aConfirmer?.action === 'bloquer' && (
        <ModaleConfirmation
          titre="Bloquer un joueur"
          action="Bloquer"
          onConfirmer={() => social.bloquerJoueur(aConfirmer.ami.id)}
          onFermer={() => setAConfirmer(null)}
        >
          {aConfirmer.ami.pseudo} sera retiré de tes amis et ne pourra plus t'écrire ni t'inviter.
        </ModaleConfirmation>
      )}
    </main>
  );
}

function AjouterAmi() {
  const { envoyerDemande, amis, demandes, bloques } = useSocial();
  const moi = useJoueurConnecte();
  const { hash } = useLocation();
  const champRef = useRef<HTMLInputElement>(null);
  const [pseudo, setPseudo] = useState('');
  const [envoyeA, setEnvoyeA] = useState('');
  const [erreur, setErreur] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);

  // Pseudos proposés pendant la saisie, une fois la frappe posée.
  const debut = pseudo.trim();
  useEffect(() => {
    if (debut.length < 2) {
      setSuggestions([]);
      return;
    }
    let annule = false;
    const minuterie = window.setTimeout(() => {
      chercherJoueurs(debut)
        .then((trouves) => {
          if (!annule) setSuggestions(trouves);
        })
        .catch(() => undefined);
    }, 250);
    return () => {
      annule = true;
      window.clearTimeout(minuterie);
    };
  }, [debut]);

  // « Ajouter un compagnon » depuis l'accueil mène à /amis#ajouter.
  useEffect(() => {
    if (hash === '#ajouter') champRef.current?.focus();
  }, [hash]);

  // Ce qu'on sait déjà sans demander au serveur
  const dejaVu = (cherche: string) => {
    const trouver = (liste: JoueurPublic[]) => liste.find((j) => j.pseudo.toLowerCase() === cherche)?.pseudo;
    if (moi.pseudo.toLowerCase() === cherche) return 'C’est ton propre pseudo.';
    const ami = trouver(amis);
    if (ami) return `${ami} est déjà dans tes amis.`;
    const bloque = trouver(bloques);
    if (bloque) return `Tu as bloqué ${bloque}. Débloque ce joueur d’abord.`;
    const sollicite = trouver(demandes.filter((d) => d.sens === 'envoyee').map((d) => d.joueur));
    return sollicite && `Ta demande à ${sollicite} est déjà en attente.`;
  };

  const envoyer = async (event: FormEvent) => {
    event.preventDefault();
    if (!pseudo.trim()) return;
    setErreur('');
    setEnvoyeA('');
    const refus = dejaVu(pseudo.trim().toLowerCase());
    if (refus) {
      setErreur(refus);
      return;
    }
    try {
      setEnvoyeA(await envoyerDemande(pseudo));
      setPseudo('');
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Envoi impossible.');
    }
  };

  // Si l'autre joueur avait déjà envoyé une demande, l'amitié est immédiate.
  const dejaAmi = amis.some((ami) => ami.pseudo === envoyeA);

  return (
    <form className="ajouter-ami" onSubmit={envoyer}>
      <div className="ajouter-ami__ligne">
        <input
          ref={champRef}
          className="saisie"
          type="text"
          aria-label="Pseudo du joueur à ajouter"
          placeholder="Pseudo du joueur"
          autoComplete="off"
          maxLength={32}
          list="pseudos-proposes"
          value={pseudo}
          onChange={(event) => setPseudo(event.target.value)}
        />
        <datalist id="pseudos-proposes">
          {suggestions.map((suggestion) => (
            <option key={suggestion} value={suggestion} />
          ))}
        </datalist>
        <button type="submit" className="bouton bouton--plein" disabled={!pseudo.trim()}>
          <UserPlus size={16} />
          Ajouter
        </button>
      </div>
      <div role="status">
        {erreur && <p className="message-erreur">{erreur}</p>}
        {envoyeA && (
          <p className="message-succes">
            {dejaAmi ? `${envoyeA} est maintenant dans tes amis.` : `Demande envoyée à ${envoyeA}.`}
          </p>
        )}
      </div>
    </form>
  );
}
