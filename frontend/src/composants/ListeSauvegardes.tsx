import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pencil, Trash2 } from 'lucide-react';
import { messageErreur } from '../connexion/api';
import { chargerSauvegarde, listerSauvegardes, renommerSauvegarde, supprimerSauvegarde, type Sauvegarde } from '../connexion/sauvegardes';
import { modeLabels, type GameMode } from '../context/multi/games';
import { useJoueur } from '../context/JoueurContext';
import Illustration from './Illustration';
import Modale from './Modale';
import '../css/Sauvegardes.css';

export const duree = (secondes: number) => {
  const minutes = Math.round(secondes / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
};

const quand = (date: string) =>
  new Date(date).toLocaleString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

interface ListeProps {
  /** Ne montrer que les aventures solo. */
  solo?: boolean;
  onChargees?: (nombre: number) => void;
}

/** Sauvegardes du compte connecté : reprendre, renommer, supprimer. */
export default function ListeSauvegardes({ solo = false, onChargees }: ListeProps) {
  const navigate = useNavigate();
  const { moi } = useJoueur();
  const [liste, setListe] = useState<Sauvegarde[] | null>(null);
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState<string | null>(null);
  const [aSupprimer, setASupprimer] = useState<Sauvegarde | null>(null);
  const [aRenommer, setARenommer] = useState<Sauvegarde | null>(null);
  const [nom, setNom] = useState('');

  useEffect(() => {
    let annule = false;
    listerSauvegardes()
      .then((toutes) => {
        if (annule) return;
        const visibles = solo ? toutes.filter((s) => s.resume.mode === 'solo') : toutes;
        setListe(visibles);
        onChargees?.(visibles.length);
      })
      .catch((err) => {
        if (annule) return;
        setErreur(messageErreur(err));
        setListe([]);
      });
    return () => {
      annule = true;
    };
  }, [solo]);

  const agir = async (id: string, action: () => Promise<void>) => {
    setErreur('');
    setEnCours(id);
    try {
      await action();
    } catch (err) {
      setErreur(messageErreur(err));
    } finally {
      setEnCours(null);
    }
  };

  const reprendre = (s: Sauvegarde) => agir(s.id, async () => navigate(await chargerSauvegarde(s.id)));
  const supprimer = (s: Sauvegarde) => {
    setASupprimer(null);
    agir(s.id, async () => {
      await supprimerSauvegarde(s.id);
      setListe((avant) => avant?.filter((x) => x.id !== s.id) ?? null);
    });
  };
  const renommer = (s: Sauvegarde) => {
    setARenommer(null);
    agir(s.id, async () => {
      const { nom: nouveau } = await renommerSauvegarde(s.id, nom);
      setListe((avant) => avant?.map((x) => (x.id === s.id ? { ...x, nom: nouveau } : x)) ?? null);
    });
  };

  if (!liste) return <p className="sauvegardes__vide">Ouverture des archives…</p>;

  return (
    <>
      {erreur && <p className="sauvegardes__erreur" role="alert">{erreur}</p>}
      {liste.length === 0 && !erreur && (
        <p className="sauvegardes__vide">Aucune sauvegarde. Le jeu en crée une tout seul à chaque tour.</p>
      )}
      <ul className="sauvegardes">
        {liste.map((s) => {
          const r = s.resume;
          return (
            <li key={s.id} className="sauvegarde">
              <Illustration className="sauvegarde__image" genre="lieu" modele={r.lieuId} nom={r.lieu} asset={`/assets/universe/medieval/places/${r.lieuId}.png`} />
              <div className="sauvegarde__infos">
                <h3>{s.nom}</h3>
                <p>
                  {r.personnage} · {r.lieu} · tour {r.tour} · {r.pv}/{r.pvMax} PV
                </p>
                <p className="sauvegarde__details">
                  {s.type === 'auto' ? 'Automatique' : 'Manuelle'}, {quand(s.majLe)} · {duree(r.secondes)} de jeu
                  {r.mode !== 'solo' && <> · {modeLabels[r.mode as GameMode] ?? r.mode} avec {r.joueurs.map((j) => j.username).filter((n) => n !== moi?.username).join(', ') || 'personne d’autre'}</>}
                  {r.fin === 'defaite' && <> · terminée par une défaite</>}
                </p>
              </div>
              <div className="sauvegarde__actions">
                <button type="button" className="sauvegarde__reprendre" disabled={Boolean(enCours)} onClick={() => reprendre(s)}>
                  {enCours === s.id ? 'Un instant…' : 'Reprendre'}
                </button>
                {s.type === 'manuelle' && (
                  <button type="button" aria-label={`Renommer ${s.nom}`} title="Renommer" onClick={() => { setNom(s.nom); setARenommer(s); }}>
                    <Pencil size={15} />
                  </button>
                )}
                <button type="button" aria-label={`Supprimer ${s.nom}`} title="Supprimer" onClick={() => setASupprimer(s)}>
                  <Trash2 size={15} />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {aSupprimer && (
        <Modale titre="Supprimer la sauvegarde" onFermer={() => setASupprimer(null)}>
          <p className="modale__texte">« {aSupprimer.nom} » sera effacée définitivement.</p>
          <div className="modale__actions">
            <button type="button" className="modale__secondaire" onClick={() => setASupprimer(null)}>Garder</button>
            <button type="button" className="modale__valider" onClick={() => supprimer(aSupprimer)}>Supprimer</button>
          </div>
        </Modale>
      )}
      {aRenommer && (
        <Modale titre="Renommer la sauvegarde" onFermer={() => setARenommer(null)}>
          <form onSubmit={(event) => { event.preventDefault(); renommer(aRenommer); }}>
            <div className="modale__champ">
              <label htmlFor="nom-sauvegarde">Nom</label>
              <input id="nom-sauvegarde" type="text" maxLength={60} value={nom} onChange={(event) => setNom(event.target.value)} />
            </div>
            <button type="submit" className="modale__valider" disabled={!nom.trim()}>Renommer</button>
          </form>
        </Modale>
      )}
    </>
  );
}
