const MINUTE = 60_000;
const HEURE = 60 * MINUTE;
const JOUR = 24 * HEURE;

function debutDuJour(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

// Nombre de jours de calendrier entre la date et aujourd'hui (0 = aujourd'hui).
export function joursEcoules(iso: string): number {
  return Math.round((debutDuJour(new Date()) - debutDuJour(new Date(iso))) / JOUR);
}


export function tempsRelatif(iso: string): string {
  const ecart = Date.now() - new Date(iso).getTime();
  if (ecart < MINUTE) return "à l'instant";
  if (ecart < HEURE) return `il y a ${Math.floor(ecart / MINUTE)} min`;
  const jours = joursEcoules(iso);
  if (jours === 0) return `il y a ${Math.floor(ecart / HEURE)} h`;
  if (jours === 1) return 'hier';
  if (jours < 7) return `il y a ${jours} jours`;
  return dateCourte(iso);
}

export function dateCourte(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

export function dateLongue(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function moisAnnee(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
}

export function heure(iso: string): string {
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

// Séparateur de journée dans une conversation.
export function jourRelatif(iso: string): string {
  const jours = joursEcoules(iso);
  if (jours === 0) return "Aujourd'hui";
  if (jours === 1) return 'Hier';
  return new Date(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}

// transforme sec -> en temps
export function duree(secondes: number): string {
  const minutes = Math.round(secondes / 60);
  if (minutes < 60) return `${minutes}\u00a0min`;
  const reste = minutes % 60;
  const heures = Math.floor(minutes / 60);
  return reste === 0 ? `${heures}\u00a0h` : `${heures}\u00a0h\u00a0${String(reste).padStart(2, '0')}`;
}
