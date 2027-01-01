import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Search, UserPlus } from 'lucide-react';
import type { JoueurPublic } from '../back/types';
import { useSocial } from '../context/SocialContext';
import Avatar from './Avatar';
import { labelsPresence } from './LigneJoueur';
import '../css/CompanionsSidebar.css';

function CompanionsSidebar() {
  const { pret, amis } = useSocial();
  const [recherche, setRecherche] = useState('');

  const trouves = amis.filter((ami) => ami.pseudo.toLowerCase().includes(recherche.trim().toLowerCase()));
  const connectes = trouves.filter((ami) => ami.presence !== 'hors-ligne');
  const horsLigne = trouves.filter((ami) => ami.presence === 'hors-ligne');
  const nombreEnLigne = amis.filter((ami) => ami.presence !== 'hors-ligne').length;

  return (
    <aside className="companions-sidebar" aria-label="Amis">
      <div className="companions-header">
        <Link to="/amis" className="companions-title">
          Amis
        </Link>
        <span className="companions-badge">{nombreEnLigne} en ligne</span>
      </div>

      <div className="companions-search">
        <Search className="search-icon" />
        <input
          type="search"
          aria-label="Rechercher un compagnon"
          placeholder="Rechercher un compagnon…"
          value={recherche}
          onChange={(event) => setRecherche(event.target.value)}
        />
      </div>

      <div className="companions-list">
        {pret && trouves.length === 0 && (
          <p className="companions-vide">
            {amis.length === 0 ? "Tu n'as pas encore d'amis ici." : 'Aucun ami à ce nom.'}
          </p>
        )}
        {connectes.map((ami) => (
          <Compagnon key={ami.id} ami={ami} />
        ))}
        {horsLigne.length > 0 && <div className="companions-separator">Hors ligne</div>}
        {horsLigne.map((ami) => (
          <Compagnon key={ami.id} ami={ami} />
        ))}
      </div>

      <Link to="/amis#ajouter" className="companions-add">
        <UserPlus className="add-icon" />
        Ajouter un compagnon
      </Link>
    </aside>
  );
}

function Compagnon({ ami }: { ami: JoueurPublic }) {
  const { conversations } = useSocial();
  const nonLus = conversations.find((c) => c.type === 'prive' && c.membres.some((m) => m.id === ami.id))?.nonLus ?? 0;

  return (
    <div className="companion-row">
      <Link to={`/profil/${ami.pseudo}`} className="companion-profil">
        <Avatar pseudo={ami.pseudo} image={ami.avatar} taille={36} presence={ami.presence} />
        <span className="companion-info">
          <span className="companion-name">{ami.pseudo}</span>
          <span className="companion-statut">
            {ami.presence === 'en-ligne' ? ami.titre : labelsPresence[ami.presence]}
          </span>
        </span>
      </Link>
      <Link
        to={`/messages/${ami.pseudo}`}
        className="companion-mail"
        aria-label={
          nonLus > 0 ? `Écrire à ${ami.pseudo}, ${nonLus} non lus` : `Écrire à ${ami.pseudo}`
        }
      >
        <Mail size={18} />
        {nonLus > 0 && <span className="compteur">{nonLus}</span>}
      </Link>
    </div>
  );
}

export default CompanionsSidebar;
