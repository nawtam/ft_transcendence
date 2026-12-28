import type { Journal } from '../../connexion/partie';
import Modale from '../Modale';

const STATUTS: Record<string, string> = { active: 'En cours', terminee: 'Accomplie', echouee: 'Perdue' };

export default function FenetreQuetes({ journal, onFermer }: { journal: Journal; onFermer: () => void }) {
  const { objectif, quetes } = journal;
  return (
    <Modale titre="Journal de quêtes" onFermer={onFermer} large>
      {objectif && (
        <section className="journal">
          <h3>{objectif.nom} <small>{objectif.xp} XP</small></h3>
          <p>{objectif.description}</p>
          <ol>
            {objectif.etapes.map((e) => (
              <li key={e.texte} className={e.faite ? 'journal__etape journal__etape--faite' : 'journal__etape'}>
                <span>{e.texte}{e.facultatif && ' (facultatif)'}</span>
                {!e.faite && e.indices && <small>{e.indices}</small>}
              </li>
            ))}
          </ol>
        </section>
      )}
      {quetes.map((q) => (
        <section key={q.id} className="journal">
          <h3>{q.nom} <small>{STATUTS[q.statut] ?? q.statut} · {q.xp} XP</small></h3>
          <ol>
            {q.etapes.map((e) => (
              <li key={e.texte} className={e.faite ? 'journal__etape journal__etape--faite' : 'journal__etape'}><span>{e.texte}</span></li>
            ))}
          </ol>
        </section>
      ))}
      {quetes.length === 0 && <p className="journal__vide">Aucune quête annexe. Les habitants du royaume ont pourtant des choses à te demander.</p>}
    </Modale>
  );
}
