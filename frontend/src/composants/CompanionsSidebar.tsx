import { useState } from 'react';
import { Ban, Check, Mail, MoreVertical, Search, Swords, User, UserMinus, UserPlus, Users, X } from 'lucide-react';
import { messageErreur } from '../connexion/api';
import { useSocial, type Ami, type Presence } from '../context/SocialContext';
import Avatar from './Avatar';
import ModaleAjouterAmi from './ModaleAjouterAmi';
import ModaleInviter from './ModaleInviter';
import ModaleProfil from './ModaleProfil';
import '../css/CompanionsSidebar.css';

const LIBELLES: Record<Presence, string> = {
  'en-ligne': 'En ligne',
  'en-partie': 'En partie',
  'hors-ligne': 'Hors ligne',
};

/** Vu pour la dernière fois, en mots. */
function depuis(date: string | null) {
  if (!date) return LIBELLES['hors-ligne'];
  const minutes = Math.round((Date.now() - new Date(date).getTime()) / 60000);
  if (minutes < 60) return `Vu il y a ${Math.max(1, minutes)} min`;
  if (minutes < 1440) return `Vu il y a ${Math.round(minutes / 60)} h`;
  return `Vu le ${new Date(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`;
}

function CompanionsSidebar() {
  const { amis, recues, envoyees, bloques, conversations, connecte, nonLus, ouvrirMessagerie, changerAmi } = useSocial();
  const [recherche, setRecherche] = useState('');
  const [ajout, setAjout] = useState(false);
  const [menuDe, setMenuDe] = useState<string | null>(null);
  const [aInviter, setAInviter] = useState<Ami | null>(null);
  const [aVoir, setAVoir] = useState<Ami | null>(null);
  const [erreur, setErreur] = useState('');

  const agir = async (id: string, action: Parameters<typeof changerAmi>[1]) => {
    setErreur('');
    setMenuDe(null);
    try {
      await changerAmi(id, action);
    } catch (err) {
      setErreur(messageErreur(err));
    }
  };

  const filtre = recherche.trim().toLowerCase();
  const visibles = amis.filter((a) => a.pseudo.toLowerCase().includes(filtre));
  const presents = visibles.filter((a) => a.statut !== 'hors-ligne');
  const absents = visibles.filter((a) => a.statut === 'hors-ligne');
  const nonLusDe = (id: string) =>
    conversations.find((c) => c.type === 'prive' && c.membres.some((m) => m.id === id))?.nonLus ?? 0;

  const ligne = (ami: Ami) => {
    const horsLigne = ami.statut === 'hors-ligne';
    const nouveaux = nonLusDe(ami.id);
    return (
      <li className="companion-row" key={ami.id}>
        <span className="companion-avatar-wrapper">
          <Avatar pseudo={ami.pseudo} embleme={ami.avatar} eteint={horsLigne} />
          <span className={`companion-dot ${ami.statut}`}></span>
        </span>
        <span className="companion-info">
          <span className="companion-name">
            {ami.pseudo} <span className="companion-niveau">Nv.{ami.niveau}</span>
          </span>
          <span className="companion-statut">{horsLigne ? depuis(ami.vu) : LIBELLES[ami.statut]}</span>
        </span>
        <button
          type="button"
          className="companion-action"
          onClick={() => ouvrirMessagerie({ amiId: ami.id })}
          aria-label={`Écrire à ${ami.pseudo}${nouveaux ? `, ${nouveaux} non lus` : ''}`}
          title="Écrire"
        >
          <Mail size={16} />
          {nouveaux > 0 && <span className="companion-mail-badge">{nouveaux}</span>}
        </button>
        <button type="button" className="companion-action" onClick={() => setAInviter(ami)} aria-label={`Inviter ${ami.pseudo} à jouer`} title="Inviter à jouer">
          <Swords size={16} />
        </button>
        <button
          type="button"
          className="companion-action"
          aria-expanded={menuDe === ami.id}
          aria-label={`Autres actions pour ${ami.pseudo}`}
          onClick={() => setMenuDe(menuDe === ami.id ? null : ami.id)}
        >
          <MoreVertical size={16} />
        </button>
        {menuDe === ami.id && (
          <span className="companion-menu">
            <button type="button" onClick={() => { setMenuDe(null); setAVoir(ami); }}><User size={13} /> Voir le profil</button>
            <button type="button" onClick={() => agir(ami.id, 'remove')}><UserMinus size={13} /> Retirer</button>
            <button type="button" onClick={() => agir(ami.id, 'block')}><Ban size={13} /> Bloquer</button>
          </span>
        )}
      </li>
    );
  };

  return (
    <aside className="companions-sidebar" aria-label="Amis">
      <div className="companions-header">
        <span className="companions-title">Amis</span>
        <span className={`companions-badge${connecte ? '' : ' companions-badge--coupe'}`}>
          {connecte ? `${amis.filter((a) => a.statut !== 'hors-ligne').length} en ligne` : 'Connexion…'}
        </span>
      </div>

      {recues.length > 0 && (
        <ul className="companions-demandes" aria-label="Demandes reçues">
          {recues.map((j) => (
            <li key={j.id}>
              <Avatar pseudo={j.pseudo} embleme={j.avatar} taille={28} />
              <span className="companion-info">
                <span className="companion-name">{j.pseudo}</span>
                <span className="companion-statut">veut être ton ami</span>
              </span>
              <button type="button" className="companion-action" onClick={() => agir(j.id, 'accept')} aria-label={`Accepter ${j.pseudo}`} title="Accepter"><Check size={16} /></button>
              <button type="button" className="companion-action" onClick={() => agir(j.id, 'remove')} aria-label={`Refuser ${j.pseudo}`} title="Refuser"><X size={16} /></button>
              <button type="button" className="companion-action" onClick={() => agir(j.id, 'block')} aria-label={`Bloquer ${j.pseudo}`} title="Bloquer"><Ban size={14} /></button>
            </li>
          ))}
        </ul>
      )}

      {amis.length > 5 && (
        <div className="companions-search">
          <Search className="search-icon" />
          <input
            type="text"
            placeholder="Rechercher un compagnon..."
            aria-label="Rechercher un compagnon"
            value={recherche}
            onChange={(event) => setRecherche(event.target.value)}
          />
        </div>
      )}

      {erreur && <p className="companions-erreur" role="alert">{erreur}</p>}

      <div className="companions-list">
        {amis.length === 0 && (
          <p className="companions-vide">Aucun compagnon pour l’instant. Ajoute un joueur par son pseudo pour lui écrire et l’inviter à ta table.</p>
        )}
        {amis.length > 0 && visibles.length === 0 && <p className="companions-vide">Aucun compagnon de ce nom.</p>}
        <ul>{presents.map(ligne)}</ul>
        {absents.length > 0 && <div className="companions-separator">Hors ligne</div>}
        <ul>{absents.map(ligne)}</ul>

        {envoyees.length > 0 && (
          <>
            <div className="companions-separator">Demandes envoyées</div>
            <ul>
              {envoyees.map((j) => (
                <li className="companion-row" key={j.id}>
                  <Avatar pseudo={j.pseudo} embleme={j.avatar} taille={28} eteint />
                  <span className="companion-info"><span className="companion-name">{j.pseudo}</span></span>
                  <button type="button" className="companion-action" onClick={() => agir(j.id, 'remove')} aria-label={`Annuler la demande à ${j.pseudo}`} title="Annuler"><X size={14} /></button>
                </li>
              ))}
            </ul>
          </>
        )}

        {bloques.length > 0 && (
          <details className="companions-bloques">
            <summary>Joueurs bloqués ({bloques.length})</summary>
            <ul>
              {bloques.map((j) => (
                <li className="companion-row" key={j.id}>
                  <span className="companion-info"><span className="companion-name">{j.pseudo}</span></span>
                  <button type="button" className="companions-lien" onClick={() => agir(j.id, 'unblock')}>Débloquer</button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      <button type="button" className="companions-add" onClick={() => setAjout(true)}>
        <UserPlus className="add-icon" />
        Ajouter un compagnon
      </button>
      <button type="button" className="companions-add" onClick={() => ouvrirMessagerie()}>
        <Users className="add-icon" />
        Messages et groupes
        {nonLus > 0 && <span className="companions-compteur">{nonLus}</span>}
      </button>

      {ajout && <ModaleAjouterAmi onFermer={() => setAjout(false)} />}
      {aVoir && <ModaleProfil ami={aVoir} onFermer={() => setAVoir(null)} />}
      {aInviter && <ModaleInviter ami={aInviter} onFermer={() => setAInviter(null)} />}
    </aside>
  );
}

export default CompanionsSidebar;
