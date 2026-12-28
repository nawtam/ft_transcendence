import type { PartieJouee, Profil } from './JoueurContext';

export interface Succes {
  id: string;
  titre: string;
  rarete: 'Commun' | 'Rare' | 'Épique' | 'Légendaire';
  categorie: 'Aventure' | 'Multijoueur' | 'Maîtrise';
  description: string;
  actuel: number;
  but: number;
}

export interface Defi {
  id: string;
  nom: string;
  description: string;
  actuel: number;
  but: number;
}

const enEquipe = (p: PartieJouee) => p.compagnons.length > 0;
const gagnee = (p: PartieJouee) => p.resultat === 'victoire';

/**
 * Succès et défis calculés à partir des parties vraiment terminées : le site
 * n'invente aucune progression. L'historique reçu s'arrête aux 30 dernières
 * parties ; les totaux viennent des statistiques, qui comptent tout.
 */
export function succesDe({ stats, historique }: Profil): Succes[] {
  const heros = new Set(historique.filter(gagnee).map((p) => p.personnageId)).size;
  const victoiresEquipe = historique.filter((p) => gagnee(p) && enEquipe(p)).length;
  const liste: Succes[] = [
    { id: 'premier-souffle', titre: 'Premier Souffle', rarete: 'Commun', categorie: 'Aventure', description: 'Terminer une première partie.', actuel: stats.parties, but: 1 },
    { id: 'chasseur', titre: 'Chasseur de Dragons', rarete: 'Rare', categorie: 'Aventure', description: 'Rapporter la langue du dragon au roi Aegon.', actuel: stats.victoires, but: 1 },
    { id: 'chroniqueur', titre: 'Chroniqueur', rarete: 'Rare', categorie: 'Aventure', description: 'Terminer 10 parties.', actuel: stats.parties, but: 10 },
    { id: 'compagnon', titre: 'Compagnon d’armes', rarete: 'Commun', categorie: 'Multijoueur', description: 'Terminer une partie en équipe.', actuel: historique.filter(enEquipe).length, but: 1 },
    { id: 'table-ronde', titre: 'Table Ronde', rarete: 'Épique', categorie: 'Multijoueur', description: 'Gagner 5 parties en équipe.', actuel: victoiresEquipe, but: 5 },
    { id: 'veteran', titre: 'Vétéran de Lancélion', rarete: 'Épique', categorie: 'Maîtrise', description: 'Atteindre le niveau 5.', actuel: stats.niveau, but: 5 },
    { id: 'quatre-destins', titre: 'Quatre Destins', rarete: 'Légendaire', categorie: 'Maîtrise', description: 'Gagner avec chacun des quatre héros.', actuel: heros, but: 4 },
  ];
  return liste.map((s) => ({ ...s, actuel: Math.min(s.actuel, s.but) }));
}

export function debutDeSemaine(maintenant = new Date()) {
  const lundi = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate());
  lundi.setDate(lundi.getDate() - ((lundi.getDay() + 6) % 7));
  return lundi;
}

export function defisDe({ historique }: Profil, maintenant = new Date()) {
  const depuis = (debut: Date) => historique.filter((p) => new Date(p.date) >= debut);
  const jour = depuis(new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate()));
  const semaine = depuis(debutDeSemaine(maintenant));
  const borne = (d: Defi) => ({ ...d, actuel: Math.min(d.actuel, d.but) });
  return {
    journaliers: [
      { id: 'j1', nom: 'Fil narratif', description: 'Terminer une partie aujourd’hui.', actuel: jour.length, but: 1 },
      { id: 'j2', nom: 'Compagnon d’armes', description: 'Terminer une partie en équipe.', actuel: jour.filter(enEquipe).length, but: 1 },
    ].map(borne),
    hebdomadaires: [
      { id: 'h1', nom: 'Vétéran de l’arène', description: 'Remporter 3 parties.', actuel: semaine.filter(gagnee).length, but: 3 },
      { id: 'h2', nom: 'Mille visages', description: 'Jouer 3 héros différents.', actuel: new Set(semaine.map((p) => p.personnageId)).size, but: 3 },
    ].map(borne),
  };
}
