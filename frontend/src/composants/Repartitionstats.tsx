import { STATS, type Stat, type Stats } from '../connexion/contenu';
import '../css/multi/Repartitionstats.css';

interface RepartitionStatsProps {
  /** Statistiques du personnage choisi, avant bonus. */
  bases?: Partial<Stats>;
  bonus: Stats;
  points: number;
  max: number;
  onChange: (bonus: Stats) => void;
}

/** Points à répartir. Le serveur refait le compte : ici, on évite seulement les erreurs. */
export default function RepartitionStats({ bases = {}, bonus, points, max, onChange }: RepartitionStatsProps) {
  const utilises = Object.values(bonus).reduce((total, valeur) => total + valeur, 0);
  const modifier = (cle: Stat, delta: number) => onChange({ ...bonus, [cle]: bonus[cle] + delta });

  return (
    <div className="repartition-stats">
      <div className="repartition-stats__entete">
        <p className="repartition-stats__titre">Affiner les statistiques</p>
        <span className="repartition-stats__points">
          {utilises}/{points} points — +{max} par attribut
        </span>
      </div>

      {STATS.map(({ cle, nom, effet }) => {
        const base = bases[cle] ?? 0;
        return (
          <div key={cle} className="repartition-stats__ligne">
            <span className="repartition-stats__nom" title={effet}>{nom}</span>
            <div className="repartition-stats__controle">
              <button type="button" onClick={() => modifier(cle, -1)} disabled={bonus[cle] === 0} aria-label={`Retirer un point de ${nom}`}>
                −
              </button>
              <span className="repartition-stats__valeur">{base + bonus[cle]}</span>
              <button
                type="button"
                onClick={() => modifier(cle, 1)}
                disabled={bonus[cle] === max || utilises === points}
                aria-label={`Ajouter un point de ${nom}`}
              >
                +
              </button>
            </div>
            <span className="repartition-stats__base">{effet}</span>
          </div>
        );
      })}
    </div>
  );
}
