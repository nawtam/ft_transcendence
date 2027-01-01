import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getClassement } from '../back/joueurs';
import type { LigneClassement } from '../back/types';
import Avatar from '../composants/Avatar';
import Onglets from '../composants/Onglets';
import { useJoueurConnecte } from '../context/JoueurContext';
import { useSocial } from '../context/SocialContext';
import { useTitrePage } from '../utils/useTitrePage';
import '../css/Classement.css';

export default function Classement() {
  useTitrePage('Classement');
  const moi = useJoueurConnecte();
  const { amis } = useSocial();
  const [lignes, setLignes] = useState<LigneClassement[] | null>(null);
  const [erreur, setErreur] = useState('');
  const [filtre, setFiltre] = useState<'tous' | 'amis'>('tous');

  useEffect(() => {
    let annule = false;
    getClassement()
      .then((resultat) => {
        if (!annule) setLignes(resultat);
      })
      .catch(() => {
        if (!annule) setErreur('Impossible de charger le classement.');
      });
    return () => {
      annule = true;
    };
  }, []);

  // Entre amis, chacun garde sa place dans le classement général.
  const affichees = (lignes ?? []).filter(
    ({ joueur }) =>
      filtre === 'tous' || joueur.id === moi.id || amis.some((ami) => ami.id === joueur.id),
  );

  return (
    <main className="page-contenu">
      <div className="entete-page">
        <div>
          <h1 className="entete-page__titre">Classement</h1>
          <p className="entete-page__sous-titre">
            Trié par victoires, puis par taux de victoire.
          </p>
        </div>
      </div>

      <section className="panneau">
        <Onglets
          label="Classement"
          actif={filtre}
          onChanger={setFiltre}
          onglets={[
            { valeur: 'tous', label: 'Tous les joueurs' },
            { valeur: 'amis', label: 'Mes amis' },
          ]}
        />
        {erreur && <p className="etat-vide">{erreur}</p>}
        {lignes && (
          <table className="classement">
            <thead>
              <tr>
                <th scope="col">Rang</th>
                <th scope="col" className="classement__joueur">Joueur</th>
                <th scope="col">Victoires</th>
                <th scope="col" className="classement__secondaire">Défaites</th>
                <th scope="col" className="classement__secondaire">Taux</th>
              </tr>
            </thead>
            <tbody>
              {affichees.map(({ rang, joueur, statistiques }) => (
                <tr key={joueur.id} className={joueur.id === moi.id ? 'classement__moi' : ''}>
                  <td className={`classement__rang classement__rang--${rang}`}>{rang}</td>
                  <td className="classement__joueur">
                    <Link to={joueur.id === moi.id ? '/profil' : `/profil/${joueur.pseudo}`}>
                      <Avatar pseudo={joueur.pseudo} image={joueur.avatar} taille={36} />
                      <span>
                        <span className="classement__pseudo">
                          {joueur.pseudo}
                          {joueur.id === moi.id && ' (toi)'}
                        </span>
                        <span className="classement__titre">{joueur.titre}</span>
                      </span>
                    </Link>
                  </td>
                  <td>{statistiques.victoires}</td>
                  <td className="classement__secondaire">{statistiques.defaites}</td>
                  <td className="classement__secondaire">
                    {statistiques.parties === 0
                      ? '0 %'
                      : `${Math.round((statistiques.victoires / statistiques.parties) * 100)} %`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
