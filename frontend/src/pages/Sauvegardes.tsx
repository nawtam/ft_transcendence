import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pencil, Trash2 } from 'lucide-react';
import { Illustration } from '../composants/jeu/Dessins';
import Modale from '../composants/Modale';
import ModaleConfirmation from '../composants/ModaleConfirmation';
import { messageErreur } from '../connexion/partie';
import {
  listerSauvegardes,
  renommerSauvegarde,
  reprendreSauvegarde,
  supprimerSauvegarde,
} from '../connexion/sauvegardes';
import type { Sauvegarde } from '../connexion/sauvegardes';
import { cheminPartie } from '../context/multi/games';
import { useSocial } from '../context/SocialContext';
import { duree, tempsRelatif } from '../utils/dates';
import { useTitrePage } from '../utils/useTitrePage';
import '../css/multi/game.css';
import '../css/Sauvegardes.css';

export default function Sauvegardes() {
  const navigate = useNavigate();
  const { partie } = useSocial();
  const [liste, setListe] = useState<Sauvegarde[] | null>(null);
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState<string | null>(null);
  const [aRenommer, setARenommer] = useState<Sauvegarde | null>(null);
  const [aSupprimer, setASupprimer] = useState<Sauvegarde | null>(null);

  useTitrePage('Sauvegardes');

  useEffect(() => {
    let annule = false;
    listerSauvegardes()
      .then((lues) => !annule && setListe(lues))
      .catch((err) => {
        if (annule) return;
        setErreur(messageErreur(err));
        setListe([]);
      });
    return () => {
      annule = true;
    };
  }, []);

  const reprendre = async (id: string) => {
    setErreur('');
    setEnCours(id);
    try {
      navigate(cheminPartie(await reprendreSauvegarde(id)));
    } catch (err) {
      setErreur(messageErreur(err));
      setEnCours(null);
    }
  };

  return (
    <main className="page-contenu">
      <header className="entete-page">
        <div>
          <h1 className="entete-page__titre">Sauvegardes</h1>
          <p className="entete-page__sous-titre">
            Reprends une partie telle qu’elle était : les lieux, les objets et les blessures de chacun. À plusieurs, il
            faut être au moins deux.
          </p>
        </div>
      </header>

      {partie && (
        <p className="sauvegardes__avis" role="status">
          Tu es déjà dans une partie. Quitte-la pour reprendre une sauvegarde.
        </p>
      )}
      {erreur && (
        <p className="message-erreur sauvegardes__avis" role="alert">
          {erreur}
        </p>
      )}

      {!liste ? (
        <p className="etat-vide">Ouverture des archives…</p>
      ) : liste.length === 0 ? (
        <p className="panneau etat-vide">
          Aucune sauvegarde pour l’instant. En jeu, le bouton « Sauvegarder » garde le moment présent.
        </p>
      ) : (
        <ul className="sauvegardes">
          {liste.map((sauvegarde) => (
            <LigneSauvegarde
              key={sauvegarde.id}
              sauvegarde={sauvegarde}
              occupe={Boolean(partie) || enCours !== null}
              onReprendre={() => reprendre(sauvegarde.id)}
              onRenommer={() => setARenommer(sauvegarde)}
              onSupprimer={() => setASupprimer(sauvegarde)}
            />
          ))}
        </ul>
      )}

      {aRenommer && (
        <ModaleRenommer
          sauvegarde={aRenommer}
          onRenommee={(nom) =>
            setListe((avant) => avant?.map((s) => (s.id === aRenommer.id ? { ...s, nom } : s)) ?? null)
          }
          onFermer={() => setARenommer(null)}
        />
      )}
      {aSupprimer && (
        <ModaleConfirmation
          titre="Supprimer la sauvegarde"
          action="Supprimer"
          onConfirmer={async () => {
            await supprimerSauvegarde(aSupprimer.id);
            setListe((avant) => avant?.filter((s) => s.id !== aSupprimer.id) ?? null);
          }}
          onFermer={() => setASupprimer(null)}
        >
          « {aSupprimer.nom} » sera effacée définitivement.
        </ModaleConfirmation>
      )}
    </main>
  );
}

interface LigneSauvegardeProps {
  sauvegarde: Sauvegarde;
  occupe: boolean;
  onReprendre: () => void;
  onRenommer: () => void;
  onSupprimer: () => void;
}

function LigneSauvegarde({ sauvegarde, occupe, onReprendre, onRenommer, onSupprimer }: LigneSauvegardeProps) {
  const { nom, type, majLe, resume } = sauvegarde;
  const solo = resume.mode === 'solo';

  return (
    <li className="panneau sauvegarde">
      <Illustration
        className="sauvegarde__lieu"
        genre="lieu"
        modele={resume.lieuId}
        nom={resume.lieu}
        asset={`/assets/universe/medieval/places/${resume.lieuId}.png`}
      />
      <div className="sauvegarde__infos">
        <h2 className="sauvegarde__nom">{nom}</h2>
        <p className="sauvegarde__details">
          {type === 'auto' ? 'Automatique' : 'Manuelle'}, {tempsRelatif(majLe)}. Tour {resume.tour},{' '}
          {duree(resume.secondes)} de jeu, {solo ? 'en solo' : `« ${resume.titre} »`}
          {resume.fin === 'defaite' && ', terminée par une défaite'}
        </p>
        <ul className="sauvegarde__heros">
          {resume.joueurs.map((heros) => (
            <li key={heros.id}>
              <Illustration
                className="sauvegarde__portrait"
                genre="heros"
                modele={heros.classe ?? ''}
                nom={heros.personnage}
                buste
              />
              <span>
                {heros.personnage} <small>{heros.username}</small>
                {heros.pvMax !== undefined && (
                  <small className="sauvegarde__etat">
                    {heros.mort ? 'Tombé au combat' : `${heros.lieu}, ${heros.pv}/${heros.pvMax} PV`}
                  </small>
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="sauvegarde__actions">
        <button type="button" className="bouton bouton--plein" onClick={onReprendre} disabled={occupe}>
          Reprendre
        </button>
        {type === 'manuelle' && (
          <button type="button" className="bouton-icone" onClick={onRenommer} aria-label={`Renommer « ${nom} »`}>
            <Pencil size={17} />
          </button>
        )}
        <button
          type="button"
          className="bouton-icone bouton-icone--danger"
          onClick={onSupprimer}
          aria-label={`Supprimer « ${nom} »`}
        >
          <Trash2 size={17} />
        </button>
      </div>
    </li>
  );
}

interface ModaleRenommerProps {
  sauvegarde: Sauvegarde;
  onRenommee: (nom: string) => void;
  onFermer: () => void;
}

function ModaleRenommer({ sauvegarde, onRenommee, onFermer }: ModaleRenommerProps) {
  const [nom, setNom] = useState(sauvegarde.nom);
  const [erreur, setErreur] = useState('');

  const valider = async () => {
    try {
      onRenommee((await renommerSauvegarde(sauvegarde.id, nom.trim())).nom);
      onFermer();
    } catch (err) {
      setErreur(messageErreur(err));
    }
  };

  return (
    <Modale titre="Renommer la sauvegarde" onFermer={onFermer}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          valider();
        }}
      >
        <div className="modale__champ">
          <label htmlFor="nom-sauvegarde">Nom</label>
          <input
            id="nom-sauvegarde"
            type="text"
            maxLength={60}
            value={nom}
            onChange={(event) => setNom(event.target.value)}
          />
        </div>
        {erreur && (
          <p className="modale__erreur" role="alert">
            {erreur}
          </p>
        )}
        <button type="submit" className="modale__valider" disabled={!nom.trim()}>
          Renommer
        </button>
      </form>
    </Modale>
  );
}
