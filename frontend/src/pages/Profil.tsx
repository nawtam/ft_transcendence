import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Ban, Mail, Settings, UserMinus, UserPlus } from 'lucide-react';
import { getHistorique, getProfil, getSucces } from '../back/joueurs';
import type { PartieTerminee, ProfilJoueur, Succes } from '../back/types';
import Avatar from '../composants/Avatar';
import { labelsPresence } from '../composants/LigneJoueur';
import ListeSucces from '../composants/ListeSucces';
import ModaleConfirmation from '../composants/ModaleConfirmation';
import Onglets from '../composants/Onglets';
import { useJoueurConnecte } from '../context/JoueurContext';
import { modeLabels } from '../context/multi/games';
import { universes } from '../context/multi/universe';
import { useSocial } from '../context/SocialContext';
import { dateCourte, duree, moisAnnee } from '../utils/dates';
import { labelsResultat } from '../utils/resultats';
import { useTitrePage } from '../utils/useTitrePage';
import '../css/profil/page.css';
import '../css/profil/banner.css';
import '../css/profil/multi.css';

interface Donnees {
  profil: ProfilJoueur;
  historique: PartieTerminee[];
  succes: Succes[];
}

// /profil : le mien. /profil/:pseudo : celui d'un autre joueur.
export default function Profil() {
  const moi = useJoueurConnecte();
  const pseudo = useParams<{ pseudo: string }>().pseudo ?? moi.pseudo;
  const cestMoi = pseudo.toLowerCase() === moi.pseudo.toLowerCase();
  useTitrePage(cestMoi ? 'Mon profil' : pseudo);

  // undefined = chargement, null = joueur inconnu
  const [donnees, setDonnees] = useState<Donnees | null | undefined>(undefined);
  const [erreur, setErreur] = useState('');
  const [onglet, setOnglet] = useState<'parcours' | 'succes'>('parcours');

  useEffect(() => {
    let annule = false;
    setDonnees(undefined);
    setErreur('');
    setOnglet('parcours');
    Promise.all([getProfil(pseudo), getHistorique(pseudo), getSucces(pseudo)])
      .then(([profil, historique, succes]) => {
        if (!annule) setDonnees(profil && { profil, historique, succes });
      })
      .catch(() => {
        if (!annule) setErreur('Impossible de charger ce profil.');
      });
    return () => {
      annule = true;
    };
  }, [pseudo]);

  if (erreur) return <p className="page-contenu etat-vide">{erreur}</p>;
  if (donnees === undefined) return null;
  if (donnees === null) {
    return (
      <main className="page-contenu etat-vide">
        <p>Aucun joueur ne s'appelle « {pseudo} ».</p>
        <Link to="/amis" className="lien-retour">
          Retour à tes amis
        </Link>
      </main>
    );
  }

  const { profil, historique, succes } = donnees;
  const nombreDebloques = succes.filter((s) => s.debloque).length;

  return (
    <main className="page-contenu">
      <div className="box-main">
        <header className="banniere">
          <Avatar pseudo={profil.pseudo} taille={96} presence={cestMoi ? undefined : profil.presence} />
          <div className="banniere__infos">
            <h1 className="banniere__pseudo">{profil.pseudo}</h1>
            <span className="banniere__titre">{profil.titre}</span>
            <p className="banniere__details">
              {!cestMoi && `${labelsPresence[profil.presence]} · `}
              {profil.nombreAmis} {profil.nombreAmis > 1 ? 'amis' : 'ami'}
              {profil.inscritLe && ` · Inscription en ${moisAnnee(profil.inscritLe)}`}
            </p>
          </div>
          <div className="banniere__actions">
            {cestMoi ? (
              <Link to="/parametres" className="bouton">
                <Settings size={16} />
                Modifier
              </Link>
            ) : (
              <ActionsRelation profil={profil} />
            )}
          </div>
        </header>

        <Onglets
          label="Profil"
          actif={onglet}
          onChanger={setOnglet}
          onglets={[
            { valeur: 'parcours', label: 'Parcours' },
            {
              valeur: 'succes',
              label: (
                <>
                  Succès <span className="onglets__compte">{nombreDebloques}/{succes.length}</span>
                </>
              ),
            },
          ]}
        />

        <div className="zone-contenu">
          {onglet === 'parcours' ? (
            <Parcours profil={profil} historique={historique} />
          ) : (
            <ListeSucces succes={succes} />
          )}
        </div>
      </div>
    </main>
  );
}

function Parcours({ profil, historique }: { profil: ProfilJoueur; historique: PartieTerminee[] }) {
  const { parties, victoires, defaites, dureeSec } = profil.statistiques;

  return (
    <div className="stat-multi">
      <section className="palmares" aria-label="Palmarès">
        <h2>Palmarès</h2>
        <div className="palmares__case">
          <strong>{parties}</strong>
          <span>Parties</span>
        </div>
        <div className="palmares__case palmares__case--victoires">
          <strong>{victoires}</strong>
          <span>{victoires > 1 ? 'Victoires' : 'Victoire'}</span>
        </div>
        <div className="palmares__case palmares__case--defaites">
          <strong>{defaites}</strong>
          <span>{defaites > 1 ? 'Défaites' : 'Défaite'}</span>
        </div>
        <div className="palmares__case">
          <strong>{duree(dureeSec)}</strong>
          <span>De jeu</span>
        </div>
      </section>

      <section className="historique">
        <h2 className="panneau__titre">Dernières parties</h2>
        {historique.length === 0 ? (
          <p className="etat-vide">Aucune partie récente à afficher.</p>
        ) : (
          <ul className="multi-historique">
            {historique.map((partie) => {
              const participant = partie.participants.find((p) => p.joueur.id === profil.id);
              const resultat = participant?.resultat ?? partie.resultat;
              return (
                <li key={partie.id}>
                  <Link to={`/historique/${partie.id}`} className="multi-partie">
                    <span className="multi-partie__corps">
                      <span className="multi-partie__titre">{partie.titre}</span>
                      <span className="multi-partie__details">
                        {universes[partie.universeId].nom} · {modeLabels[partie.mode]}
                        {participant && ` · ${participant.personnage}`}
                      </span>
                    </span>
                    <span className="multi-partie__date">{dateCourte(partie.joueLe)}</span>
                    <span className={`multi-resultat multi-resultat--${resultat}`}>
                      {labelsResultat[resultat]}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function ActionsRelation({ profil }: { profil: ProfilJoueur }) {
  const social = useSocial();
  const [erreur, setErreur] = useState('');
  const [confirmation, setConfirmation] = useState<'retirer' | 'bloquer' | null>(null);

  const estAmi = social.amis.some((ami) => ami.id === profil.id);
  const estBloque = social.bloques.some((joueur) => joueur.id === profil.id);
  const demande = social.demandes.find((d) => d.joueur.id === profil.id);

  const agir = (action: () => Promise<unknown>) => async () => {
    setErreur('');
    try {
      await action();
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Action impossible.');
    }
  };

  if (estBloque) {
    return (
      <button type="button" className="bouton" onClick={agir(() => social.debloquerJoueur(profil.id))}>
        Débloquer
      </button>
    );
  }

  return (
    <>
      {estAmi && (
        <>
          <Link to={`/messages/${profil.pseudo}`} className="bouton bouton--plein">
            <Mail size={16} />
            Écrire
          </Link>
          <button
            type="button"
            className="bouton-icone"
            aria-label={`Retirer ${profil.pseudo} de tes amis`}
            title="Retirer de tes amis"
            onClick={() => setConfirmation('retirer')}
          >
            <UserMinus size={18} />
          </button>
        </>
      )}
      {!estAmi && !demande && (
        <button
          type="button"
          className="bouton bouton--plein"
          onClick={agir(() => social.envoyerDemande(profil.pseudo))}
        >
          <UserPlus size={16} />
          Ajouter en ami
        </button>
      )}
      {demande?.sens === 'recue' && (
        <button
          type="button"
          className="bouton bouton--plein"
          onClick={agir(() => social.accepterDemande(demande.id))}
        >
          Accepter sa demande
        </button>
      )}
      {demande?.sens === 'envoyee' && (
        <button type="button" className="bouton" onClick={agir(() => social.supprimerDemande(demande.id))}>
          Annuler la demande
        </button>
      )}
      <button
        type="button"
        className="bouton-icone bouton-icone--danger"
        aria-label={`Bloquer ${profil.pseudo}`}
        title="Bloquer"
        onClick={() => setConfirmation('bloquer')}
      >
        <Ban size={18} />
      </button>
      {erreur && <p className="message-erreur">{erreur}</p>}

      {confirmation === 'retirer' && (
        <ModaleConfirmation
          titre="Retirer un ami"
          action="Retirer"
          onConfirmer={() => social.retirerAmi(profil.id)}
          onFermer={() => setConfirmation(null)}
        >
          {profil.pseudo} ne sera plus dans ta liste. Il faudra une nouvelle demande pour redevenir amis.
        </ModaleConfirmation>
      )}
      {confirmation === 'bloquer' && (
        <ModaleConfirmation
          titre="Bloquer un joueur"
          action="Bloquer"
          onConfirmer={() => social.bloquerJoueur(profil.id)}
          onFermer={() => setConfirmation(null)}
        >
          {profil.pseudo} ne pourra plus t'écrire ni t'inviter{estAmi ? ', et sera retiré de tes amis' : ''}.
        </ModaleConfirmation>
      )}
    </>
  );
}
