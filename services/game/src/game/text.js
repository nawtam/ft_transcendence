/** Comparaison de textes tolérante : accents, majuscules, fautes de frappe. */
const STOP_WORDS = new Set(('a ai as au aux avec c ce ces cet cette d dans de des donc du elle en est et eux ici il ils j je l la le les leur '
  + 'lui m ma mais me mes moi mon n ne nos notre nous on or par pas pour qu que qui s sa sans se ses si son sous sur t ta te tes toi ton tu un '
  + 'une vers vos votre vous y').split(' '));

// Mots courants proches d'un nom du jeu : « force » ne doit pas devenir « forge ».
const NEVER_FUZZY = new Set(('force forces forte fort porte portes pose poste pour tour tout tours point points mort morts corps coup coups '
  + 'cours court route routes monde moins mieux place faire fait dire dit aller alle prend prends combat donne donner monte monter sonne '
  + 'homme femme temps autre autres chose choses comme comment quand quoi dois droite gauche marche mange lache tache fois roue loup loupe '
  + 'bouche bout voir vois voix loin foi avant arriere entre pres garder regarde parler parle attaque cherche chercher question reponse '
  + 'peux veux vais suis sais gens dame').split(' '));

function normalize(text) {
  return String(text ?? '')
    .replace(/œ/g, 'oe')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9?]+/g, ' ')
    .trim();
}

const tokenize = (text) => normalize(text).replace(/\?/g, ' ').split(' ').filter(Boolean);
const significant = (text) => tokenize(text).filter((t) => !STOP_WORDS.has(t));

/** Nombre de fautes entre deux mots (ajout, oubli, remplacement, inversion). */
function distance(a, b, max = 3) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before = [];
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = previous;
    previous = row;
  }
  return previous[b.length];
}

const singular = (w) => (w.length > 3 ? w.replace(/[sx]$/, '') : w);

/** Ressemblance de deux mots déjà normalisés, de 0 à 1. */
function similarity(word, wanted) {
  if (word === wanted) return 1;
  if (singular(word) === singular(wanted)) return 0.97;
  if (word.length < 4 || wanted.length < 4 || NEVER_FUZZY.has(word)) return 0;
  const allowed = Math.max(word.length, wanted.length) >= 8 ? 2 : 1;
  const faults = distance(singular(word), singular(wanted), allowed);
  return faults <= allowed ? 0.9 - faults * 0.08 : 0;
}

module.exports = { normalize, tokenize, significant, similarity, distance, STOP_WORDS };
