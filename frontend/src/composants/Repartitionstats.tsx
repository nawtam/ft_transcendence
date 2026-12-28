import type { Attribut, Personnage } from '../context/multi/Personnages';
import '../css/multi/Repartitionstats.css';

export type Bonus = Record<Attribut, number>;

export const BONUS_VIDE: Bonus = { force: 0, agilite: 0, intelligence: 0, charisme: 0 };

const NOMS: Record<Attribut, string> = {
  force: 'Force',
  agilite: 'Agilité',
  intelligence: 'Intelligence',
  charisme: 'Charisme',
};
const ATTRIBUTS = Object.keys(NOMS) as Attribut[];

const BONUS_MAX_PAR_ATTRIBUT = 3;

interface RepartitionStatsProps {
  personnage: Personnage;
  bonus: Bonus;
  onChanger: (bonus: Bonus) => void;
  // Une fois prêt changement stat impossible
  verrouille: boolean;
}

export default function RepartitionStats({
  personnage,
  bonus,
  onChanger,
  verrouille,
}: RepartitionStatsProps) {
  const pointsUtilises = Object.values(bonus).reduce((total, valeur) => total + valeur, 0);
  const pointsRestants = personnage.points - pointsUtilises;

  return (
    <div className="repartition-stats">
      <div className="repartition-stats__entete">
        <p className="panneau-briefing__sous-titre">Affiner les statistiques</p>
        <span className="repartition-stats__points">
          {pointsRestants} {pointsRestants > 1 ? 'points restants' : 'point restant'}, +
          {BONUS_MAX_PAR_ATTRIBUT} max par attribut
        </span>
      </div>

      {ATTRIBUTS.map((attribut) => {
        const base = personnage.statsDeBase[attribut];
        const valeur = base + bonus[attribut];
        const modifier = (delta: number) =>
          onChanger({ ...bonus, [attribut]: bonus[attribut] + delta });

        return (
          <div key={attribut} className="repartition-stats__ligne">
            <span className="repartition-stats__nom">{NOMS[attribut]}</span>
            <div className="repartition-stats__controle">
              <button
                type="button"
                aria-label={`Retirer un point en ${NOMS[attribut]}`}
                onClick={() => modifier(-1)}
                disabled={verrouille || bonus[attribut] === 0}
              >
                −
              </button>
              <span className="repartition-stats__valeur">{valeur}</span>
              <button
                type="button"
                aria-label={`Ajouter un point en ${NOMS[attribut]}`}
                onClick={() => modifier(1)}
                disabled={
                  verrouille ||
                  pointsRestants <= 0 ||
                  bonus[attribut] >= BONUS_MAX_PAR_ATTRIBUT ||
                  valeur >= personnage.statMax
                }
              >
                +
              </button>
            </div>
            <span className="repartition-stats__base">base {base}</span>
          </div>
        );
      })}
    </div>
  );
}
