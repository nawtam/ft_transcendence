import { STATS } from '../../connexion/contenu';
import type { Equipier, EtatJoueur } from '../../connexion/partie';
import type { Personnage } from '../../connexion/contenu';
import Illustration from '../Illustration';
import Modale from '../Modale';
import PresentationHeros from '../PresentationHeros';

/** Sa propre fiche : tout ce qui compte pour jouer. */
export function MaFiche({ etat, onFermer }: { etat: EtatJoueur; onFermer: () => void }) {
  const { fiche } = etat;
  return (
    <Modale titre="Feuille de personnage" onFermer={onFermer} large>
      <article className="presentation-heros">
        <Illustration className="presentation-heros__portrait" genre="heros" modele={fiche.classe} nom={fiche.nom} asset={fiche.asset} />
        <div>
          <h3>{fiche.nom} <small>{fiche.classe}</small></h3>
          <p>{fiche.description}</p>
          <p className="presentation-heros__histoire">{fiche.histoire}</p>
        </div>
      </article>
      <dl className="fiche__valeurs">
        <div><dt>Points de vie</dt><dd>{etat.hp}/{etat.maxHp}</dd></div>
        {STATS.map(({ cle, nom }) => <div key={cle}><dt>{nom}</dt><dd>{fiche.stats[cle]}</dd></div>)}
        <div><dt>Attaque</dt><dd>{fiche.attaque} <small>{fiche.arme}</small></dd></div>
        <div><dt>Défense</dt><dd>{fiche.defense}</dd></div>
        <div><dt>Expérience gagnée</dt><dd>{fiche.xp}</dd></div>
      </dl>
      {fiche.capacite && (
        <p className="modale__texte">
          <strong>{fiche.capacite.nom}.</strong> {fiche.capacite.description}{' '}
          <em>{fiche.capacite.attente > 0 ? `De nouveau prête dans ${fiche.capacite.attente} tour${fiche.capacite.attente > 1 ? 's' : ''}.` : 'Prête : dis « j’utilise ma capacité ».'}</em>
        </p>
      )}
      {fiche.effets.length > 0 && <p className="modale__texte">En ce moment : {fiche.effets.join(', ')}.</p>}
      {fiche.mort && <p className="modale__texte">{fiche.mort.cause}, {fiche.mort.lieu}.</p>}
    </Modale>
  );
}

/** Fiche d'un compagnon : son héros, où il est et dans quel état. */
export function FicheCompagnon({ equipier, personnage, onFermer }: { equipier: Equipier; personnage?: Personnage; onFermer: () => void }) {
  return (
    <Modale titre={equipier.personnage} onFermer={onFermer} large>
      {personnage && <PresentationHeros personnage={personnage} />}
      <dl className="fiche__valeurs">
        <div><dt>Joueur</dt><dd>{equipier.username}</dd></div>
        <div><dt>Points de vie</dt><dd>{equipier.mort ? 'Tombé au combat' : `${equipier.hp}/${equipier.maxHp}`}</dd></div>
        <div><dt>Lieu</dt><dd>{equipier.lieu}</dd></div>
        <div><dt>Expérience gagnée</dt><dd>{equipier.xp}</dd></div>
      </dl>
    </Modale>
  );
}
