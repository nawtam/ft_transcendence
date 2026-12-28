/**
 * Contrôles faits avant l'envoi, pour répondre tout de suite. Le serveur refait les
 * mêmes (services/auth/src/schemas/auth.py et password_policy.py) : lui seul fait foi.
 */
export function verifierPseudo(pseudo: string) {
  const texte = pseudo.trim();
  if (!texte) return 'Choisis un pseudo.';
  if (texte.length < 3 || texte.length > 32) return 'Le pseudo doit faire entre 3 et 32 caractères.';
  if (!/^[A-Za-z0-9_-]+$/.test(texte)) return 'Le pseudo n’accepte que des lettres sans accent, des chiffres, « _ » et « - ».';
  return '';
}

export function verifierEmail(email: string) {
  if (!email.trim()) return 'Indique ton adresse mail.';
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) ? '' : 'Cette adresse mail n’est pas valide.';
}

export function verifierNouveauMdp(mdp: string, pseudo: string, email: string) {
  if (!mdp) return 'Choisis un mot de passe.';
  if (mdp.length < 8 || mdp.length > 128) return 'Le mot de passe doit faire entre 8 et 128 caractères.';
  const minuscules = mdp.toLowerCase();
  const personnels = [pseudo.trim(), email.split('@')[0]].map((m) => m.toLowerCase()).filter((m) => m.length >= 4);
  if (personnels.some((m) => minuscules.includes(m))) return 'Le mot de passe ne doit contenir ni ton pseudo ni ton adresse mail.';
  return '';
}
