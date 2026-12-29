import { useId, useState } from 'react';
import type { ReactNode } from 'react';

// Dessins de la page de jeu : figurines, décors des lieux, scène et illustrations.

/* ===================== Figurines ===================== */
/*
 * Figurines de papier découpé. Chaque dessin est posé deux fois : une première
 * fois en clair et épais (le bord du papier), puis avec ses couleurs.
 */

type GenreFigurine = 'heros' | 'pnj' | 'monstre' | 'objet';

const PEAU = '#d9b08c';
const FER = '#9aa3ab';
const FER_SOMBRE = '#5f6870';
const OR = '#d9a84e';
const BOIS = '#6b4425';
const CUIR = '#4a3020';

interface Tenue {
  habit: string;
  ombre: string;
  cape?: string;
  robe?: boolean;
  cheveux?: string;
  coiffe?: ReactNode;
  devant?: ReactNode;
  derriere?: ReactNode;
}

function humain({ habit, ombre, cape, robe = false, cheveux, coiffe, devant, derriere }: Tenue): ReactNode {
  return (
    <>
      {derriere}
      {cape && <path d="M33 60 Q50 50 67 60 L82 138 Q50 148 18 138 Z" fill={cape} />}
      {robe ? (
        <path d="M37 58 Q50 52 63 58 L76 150 H24 Z" fill={habit} />
      ) : (
        <>
          <path d="M36 108 H49 V142 H54 V150 H33 V142 Z" fill={CUIR} />
          <path d="M51 108 H64 L67 142 V150 H48 V142 Z" fill={CUIR} />
          <path d="M35 60 Q50 52 65 60 L69 114 H31 Z" fill={habit} />
        </>
      )}
      <path d="M50 56 L65 60 L69 114 H50 Z" fill={ombre} opacity="0.55" />
      <path d="M36 61 L25 98 L33 101 L43 72 Z" fill={habit} />
      <path d="M64 61 L75 98 L67 101 L57 72 Z" fill={ombre} />
      <circle cx="29" cy="101" r="4.5" fill={PEAU} />
      <circle cx="71" cy="101" r="4.5" fill={PEAU} />
      <rect x="46" y="46" width="8" height="12" fill={PEAU} />
      {cheveux && <path d="M35 40 Q35 22 50 22 Q65 22 65 40 L66 58 H58 L58 40 H42 L42 58 H34 Z" fill={cheveux} />}
      <ellipse cx="50" cy="39" rx="10.5" ry="12.5" fill={PEAU} />
      {cheveux && <path d="M39 37 Q40 25 50 25 Q60 25 61 37 Q54 31 39 37 Z" fill={cheveux} />}
      {coiffe}
      {devant}
    </>
  );
}

const epee = (x: number, y: number, angle: number, garde = OR) => (
  <g transform={`translate(${x} ${y}) rotate(${angle})`}>
    <path d="M-2.6 -4 H2.6 V-54 L0 -62 L-2.6 -54 Z" fill={FER} />
    <path d="M0 -4 H2.6 V-54 L0 -62 Z" fill={FER_SOMBRE} />
    <rect x="-9" y="-6" width="18" height="4" fill={garde} />
    <rect x="-2" y="-2" width="4" height="12" fill={BOIS} />
    <circle cx="0" cy="12" r="3" fill={garde} />
  </g>
);

const barbe = (couleur: string) => <path d="M40 43 Q50 50 60 43 L57 60 Q50 68 43 60 Z" fill={couleur} />;

const heros: Record<string, ReactNode> = {
  chevalier: humain({
    habit: FER, ombre: FER_SOMBRE, cape: '#7c2a38',
    coiffe: (
      <>
        <path d="M37 45 V34 Q38 22 50 22 Q62 22 63 34 V45 L57 52 H43 Z" fill={FER} />
        <path d="M50 22 Q62 22 63 34 V45 L57 52 H50 Z" fill={FER_SOMBRE} />
        <rect x="39" y="36" width="22" height="3.5" fill="#1d1510" />
        <path d="M50 24 Q52 6 70 10 Q60 14 58 25 Z" fill="#a83a4c" />
      </>
    ),
    devant: (
      <>
        {epee(73, 100, 12)}
        <path d="M12 74 H42 V96 Q40 114 27 122 Q14 114 12 96 Z" fill="#7c2a38" />
        <path d="M27 78 V118 M16 92 H38" stroke={OR} strokeWidth="4" fill="none" />
      </>
    ),
  }),
  voleuse: humain({
    habit: '#3c4a3f', ombre: '#232e27', cape: '#2a3a35',
    coiffe: (
      <>
        <path d="M33 56 Q30 20 50 16 Q70 20 67 56 L59 50 Q62 30 50 28 Q38 30 41 50 Z" fill="#2a3a35" />
        <path d="M40 41 H60 V50 Q50 56 40 50 Z" fill="#1d2823" />
      </>
    ),
    devant: (
      <>
        <path d="M25 101 l-9 -22 l5 -1 l9 21 Z" fill={FER} />
        <path d="M75 101 l9 -22 l-5 -1 l-9 21 Z" fill={FER_SOMBRE} />
        <rect x="32" y="96" width="36" height="6" fill={CUIR} />
        <rect x="47" y="95" width="7" height="8" fill={OR} />
      </>
    ),
  }),
  mage: humain({
    habit: '#4a3a78', ombre: '#2f2450', robe: true, cheveux: '#c9c2b4',
    derriere: (
      <>
        <rect x="76" y="32" width="4" height="118" fill={BOIS} />
        <path d="M78 14 L87 26 L78 38 L69 26 Z" fill="#9b83e0" />
        <path d="M78 14 L87 26 L78 38 Z" fill="#6f58b8" />
      </>
    ),
    coiffe: (
      <>
        {barbe('#c9c2b4')}
        <path d="M30 32 Q50 24 70 32 L66 35 Q50 29 34 35 Z" fill="#2f2450" />
        <path d="M37 30 L54 -2 L63 30 Q50 25 37 30 Z" fill="#4a3a78" />
      </>
    ),
    devant: <path d="M42 92 H58 L56 98 H44 Z" fill={OR} />,
  }),
  pretresse: humain({
    habit: '#e6dcc6', ombre: '#b9a884', robe: true, cheveux: '#8a5a2c',
    coiffe: <path d="M36 34 Q50 22 64 34 L62 37 Q50 29 38 37 Z" fill={OR} />,
    derriere: <circle cx="50" cy="38" r="24" fill="none" stroke={OR} strokeWidth="3.5" />,
    devant: (
      <>
        <path d="M46 70 H54 V78 H62 V85 H54 V106 H46 V85 H38 V78 H46 Z" fill={OR} />
        <path d="M24 150 L30 120 H35 L31 150 Z M76 150 L70 120 H65 L69 150 Z" fill="#c1445f" />
      </>
    ),
  }),
  aventurier: humain({
    habit: '#7a5a34', ombre: '#4e3820', cape: '#3f4d36', cheveux: '#4a2f1c',
    devant: (
      <>
        {epee(73, 100, 14)}
        <path d="M36 62 L64 100" stroke={CUIR} strokeWidth="5" fill="none" />
      </>
    ),
  }),
};

const personnages: [RegExp, ReactNode][] = [
  [/\broi\b|\breine\b/i, humain({
    habit: '#8a2f3f', ombre: '#5b1c29', cape: '#2c3f66', robe: true, cheveux: '#b9b0a0',
    coiffe: <>{barbe('#b9b0a0')}<path d="M36 30 L34 14 L43 22 L50 10 L57 22 L66 14 L64 30 Z" fill={OR} /></>,
    devant: <><path d="M36 60 Q50 74 64 60 L66 70 Q50 84 34 70 Z" fill="#efe6d2" /><rect x="71" y="58" width="4" height="60" fill={OR} /><circle cx="73" cy="56" r="6" fill={OR} /></>,
  })],
  [/forgeron/i, humain({
    habit: '#8a6a48', ombre: '#5e452c', cheveux: '#33231a',
    coiffe: barbe('#33231a'),
    devant: <><path d="M39 70 H61 L65 122 H35 Z" fill={CUIR} /><g transform="rotate(16 74 100)"><rect x="72" y="62" width="4" height="44" fill={BOIS} /><rect x="62" y="50" width="24" height="14" fill={FER_SOMBRE} /></g></>,
  })],
  [/aubergiste|tavernier/i, humain({
    habit: '#a5562e', ombre: '#6e361b', cheveux: '#6b4425',
    devant: <><path d="M38 76 H62 L66 124 H34 Z" fill="#e6dcc6" /><rect x="12" y="84" width="17" height="20" fill={BOIS} /><path d="M12 88 h-6 v11 h6" fill="none" stroke={BOIS} strokeWidth="3.5" /><path d="M11 84 q4 -7 9 -3 q6 -4 9 3 Z" fill="#f4ecd9" /></>,
  })],
  [/fleuriste/i, humain({
    habit: '#5c7d55', ombre: '#3b5537', robe: true, cheveux: '#a5562e',
    coiffe: <><circle cx="40" cy="28" r="4" fill="#c1445f" /><circle cx="50" cy="24" r="4" fill="#e6dcc6" /><circle cx="60" cy="28" r="4" fill="#c1445f" /></>,
    devant: <><path d="M16 94 H44 L40 112 H20 Z" fill={BOIS} /><circle cx="20" cy="90" r="5" fill="#c1445f" /><circle cx="30" cy="86" r="6" fill={OR} /><circle cx="40" cy="90" r="5" fill="#9b83e0" /></>,
  })],
  [/dame du lac/i, humain({
    habit: '#7fb8b4', ombre: '#4c8583', cape: '#2f6467', robe: true, cheveux: '#dfe9e4',
    coiffe: <><path d="M38 32 Q50 24 62 32" stroke="#cfe9ea" strokeWidth="3" fill="none" /><circle cx="50" cy="27" r="3" fill="#cfe9ea" /></>,
    devant: <path d="M10 150 Q20 136 32 146 Q42 134 52 146 Q62 134 72 146 Q82 136 92 150 Z" fill="#4c8583" />,
  })],
  [/malakor|sorci|mage|vran/i, humain({
    habit: '#26364f', ombre: '#162236', cape: '#1a2233', robe: true,
    coiffe: <><path d="M33 58 Q28 18 50 14 Q72 18 67 58 L59 52 Q63 30 50 28 Q37 30 41 52 Z" fill="#1a2233" /><circle cx="46" cy="40" r="1.8" fill="#7cc4f0" /><circle cx="54" cy="40" r="1.8" fill="#7cc4f0" /></>,
    devant: <path d="M71 98 Q60 84 71 70 Q70 80 78 76 Q86 88 71 98 Z" fill="#7cc4f0" />,
  })],
];

const villageois = humain({ habit: '#8b7350', ombre: '#5c4a31', cheveux: '#4a2f1c', devant: <rect x="32" y="94" width="36" height="5" fill={CUIR} /> });

const monstres: [RegExp, ReactNode][] = [
  [/loup|chien|wolf/i, (
    <>
      <path d="M6 100 Q-2 78 10 66 Q12 84 24 88 Z" fill="#2c3140" />
      <path d="M16 92 Q30 72 58 76 L74 70 L88 92 L80 112 H26 Z" fill="#3b4254" />
      <path d="M22 106 H34 L32 142 L36 150 H22 L24 138 Z M62 106 H76 L74 142 L78 150 H64 L64 138 Z" fill="#2c3140" />
      <path d="M40 108 H50 L49 142 L52 150 H40 Z" fill="#232735" />
      <path d="M62 78 L66 50 L76 62 L86 48 L88 66 L104 84 L98 92 L80 94 Z" fill="#3b4254" />
      <path d="M88 66 L104 84 L98 92 L84 84 Z" fill="#232735" />
      <circle cx="83" cy="70" r="2.8" fill="#e8c34e" />
      <path d="M90 92 l2 6 l3 -6 Z M97 91 l2 5 l2 -6 Z" fill="#f4ecd9" />
    </>
  )],
  [/pillard|bandit|brigand|voleur/i, humain({
    habit: '#5d3b2a', ombre: '#38231a', cape: '#3a2c22', cheveux: '#231812',
    coiffe: <><path d="M39 40 H61 V50 Q50 57 39 50 Z" fill="#7c2a38" /><path d="M38 31 H62 V36 H38 Z" fill="#7c2a38" /></>,
    devant: <><g transform="rotate(20 74 100)"><rect x="72" y="50" width="4" height="54" fill={BOIS} /><path d="M76 50 Q96 54 92 78 Q86 68 76 70 Z" fill={FER} /></g><path d="M34 70 l-9 -7 l4 9 Z M66 70 l9 -7 l-4 9 Z" fill="#6b7a3e" /></>,
  })],
  [/orc|ogre|troll|gobelin/i, (
    <>
      <path d="M28 108 H48 V150 H26 Z M52 108 H72 L74 150 H52 Z" fill={CUIR} />
      <path d="M22 58 Q50 44 78 58 L80 114 H20 Z" fill="#5f7a45" />
      <path d="M50 50 Q66 50 78 58 L80 114 H50 Z" fill="#415730" />
      <path d="M24 88 H76 L80 116 H20 Z" fill={CUIR} />
      <path d="M22 60 L6 96 L16 102 L32 76 Z M78 60 L94 96 L84 102 L68 76 Z" fill="#5f7a45" />
      <path d="M32 42 Q32 20 50 20 Q68 20 68 42 Q66 60 50 60 Q34 60 32 42 Z" fill="#5f7a45" />
      <path d="M32 36 L18 28 L31 46 Z M68 36 L82 28 L69 46 Z" fill="#415730" />
      <path d="M40 50 l2 -11 l5 10 Z M60 50 l-2 -11 l-5 10 Z" fill="#f4ecd9" />
      <circle cx="43" cy="34" r="2.6" fill="#c1445f" /><circle cx="57" cy="34" r="2.6" fill="#c1445f" />
      <g transform="rotate(14 90 100)"><rect x="88" y="34" width="5" height="72" fill={BOIS} /><path d="M92 36 Q112 42 106 66 L92 60 Z" fill={FER} /></g>
    </>
  )],
  [/dragon/i, (
    <>
      <path d="M44 84 L4 34 L14 88 L2 98 L34 104 Z M60 84 L100 34 L88 88 L102 98 L70 104 Z" fill="#5b1c29" />
      <path d="M34 84 Q52 66 70 84 L78 140 Q52 154 26 140 Z" fill="#8a2f3f" />
      <path d="M42 82 Q40 50 50 34 L68 30 L86 44 L72 52 L60 54 Q58 70 64 84 Z" fill="#8a2f3f" />
      <path d="M50 34 L42 18 L58 28 Z M58 31 L58 14 L68 30 Z" fill={OR} />
      <circle cx="66" cy="39" r="3" fill="#e8c34e" />
      <path d="M42 92 H62 L66 138 Q52 144 38 138 Z" fill="#c98a4a" />
    </>
  )],
];

const bete = (
  <>
    <path d="M14 118 Q12 70 50 62 Q88 70 86 118 L92 150 H8 Z" fill="#3a2f3f" />
    <path d="M26 74 L18 46 L38 64 Z M74 74 L82 46 L62 64 Z" fill="#241c28" />
    <circle cx="39" cy="90" r="5" fill="#e8c34e" /><circle cx="61" cy="90" r="5" fill="#e8c34e" />
    <path d="M30 108 L36 118 L42 108 L50 120 L58 108 L64 118 L70 108 Z" fill="#f4ecd9" />
  </>
);

const objets: [RegExp, ReactNode][] = [
  [/coffre/i, <><path d="M14 112 Q14 92 30 92 H70 Q86 92 86 112 Z" fill="#7d5230" /><rect x="14" y="112" width="72" height="38" fill={BOIS} /><path d="M24 93 h7 v57 h-7 Z M69 93 h7 v57 h-7 Z M14 110 h72 v6 H14 Z" fill={FER_SOMBRE} /><rect x="43" y="106" width="14" height="17" fill={OR} /></>],
  [/barque|bateau/i, <><path d="M2 118 H98 Q90 148 72 150 H28 Q10 148 2 118 Z" fill={BOIS} /><path d="M2 118 H98 L96 125 H4 Z" fill="#8d6038" /><path d="M34 118 L78 70 L84 74 L44 118 Z" fill="#8d6038" /></>],
  [/enclume/i, <><path d="M8 92 H36 V88 H92 V102 Q72 106 66 116 V126 H36 V116 Q30 104 8 92 Z" fill={FER_SOMBRE} /><path d="M36 88 H92 V93 H36 Z" fill={FER} /><path d="M28 126 H74 L80 150 H22 Z" fill={BOIS} /></>],
  [/puits/i, <><rect x="18" y="62" width="6" height="56" fill={BOIS} /><rect x="76" y="62" width="6" height="56" fill={BOIS} /><path d="M8 66 L50 38 L92 66 Z" fill="#7c3a2a" /><rect x="48" y="62" width="3" height="32" fill="#b7ab98" /><path d="M42 92 H57 L55 106 H44 Z" fill={FER_SOMBRE} /><path d="M12 112 H88 V150 H12 Z" fill="#8b8478" /><path d="M12 112 H88 V120 H12 Z M30 120 h3 v14 h-3 Z M62 120 h3 v14 h-3 Z M12 134 h76 v3 H12 Z M46 137 h3 v13 h-3 Z" fill="#625c52" /></>],
  [/potion|[ée]lixir|philtre|fiole/i, <><path d="M42 92 H58 V106 Q74 114 74 130 Q74 150 50 150 Q26 150 26 130 Q26 114 42 106 Z" fill="#cfe0dc" /><path d="M29 126 H71 Q74 148 50 148 Q26 148 29 126 Z" fill="#4a86c9" /><rect x="40" y="84" width="20" height="9" fill={BOIS} /></>],
  [/fleur|herbe|plante/i, <><path d="M49 112 H53 V150 H49 Z" fill="#3b5537" /><path d="M51 134 Q66 122 74 130 Q66 142 51 140 Z" fill="#5c7d55" /><g fill="#6f58b8"><ellipse cx="51" cy="92" rx="8" ry="15" /><ellipse cx="36" cy="102" rx="14" ry="8" /><ellipse cx="66" cy="102" rx="14" ry="8" /><ellipse cx="42" cy="116" rx="8" ry="12" /><ellipse cx="60" cy="116" rx="8" ry="12" /></g><circle cx="51" cy="104" r="7" fill="#e3dcf5" /></>],
  [/lingot|acier|minerai/i, <><path d="M20 130 H66 L74 150 H12 Z" fill={FER_SOMBRE} /><path d="M20 130 L28 122 H70 L66 130 Z" fill={FER} /><path d="M66 130 L70 122 L84 142 L74 150 Z" fill="#474f56" /></>],
  [/[ée]p[ée]e|lame|dague|excalibur|hache|arc\b/i, epee(50, 138, 0)],
  [/\bcl(é|ef)/i, <><circle cx="50" cy="98" r="14" fill="none" stroke={OR} strokeWidth="7" /><path d="M46 110 H54 V150 H46 Z M54 132 H66 V138 H54 Z M54 143 H63 V149 H54 Z" fill={OR} /></>],
  [/livre|parchemin|lettre|carte/i, <><path d="M22 98 H78 V146 H22 Z" fill="#e6dcc6" /><path d="M16 94 H84 V102 H16 Z M16 142 H84 V150 H16 Z" fill="#b9a884" /><path d="M32 110 h36 v3 h-36 Z M32 119 h36 v3 h-36 Z M32 128 h24 v3 h-24 Z" fill="#7a6545" /></>],
];

const sac = <><path d="M34 108 Q50 98 66 108 Q86 126 80 144 Q78 150 50 150 Q22 150 20 144 Q14 126 34 108 Z" fill="#8a6a48" /><path d="M38 108 L32 92 H68 L62 108 Z" fill="#6b4e32" /><rect x="35" y="104" width="30" height="6" fill={OR} /></>;

const trouver = (liste: [RegExp, ReactNode][], nom: string, defaut: ReactNode) =>
  liste.find(([motif]) => motif.test(nom))?.[1] ?? defaut;

function dessin(genre: GenreFigurine, modele: string): ReactNode {
  if (genre === 'heros') {
    const classe = modele.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    return heros[classe] ?? heros.aventurier;
  }
  if (genre === 'pnj') return trouver(personnages, modele, villageois);
  if (genre === 'monstre') return trouver(monstres, modele, bete);
  return trouver(objets, modele, sac);
}

interface FigurineProps {
  genre: GenreFigurine;
  /** Classe pour un héros, nom pour les autres : choisit le dessin. */
  modele: string;
  nom: string;
  detail?: string;
  vie?: { pv: number; max: number };
  actif?: boolean;
}

export function Figurine({ genre, modele, nom, detail, vie, actif = false }: FigurineProps) {
  const image = dessin(genre, modele);
  return (
    <figure className={`figurine figurine--${genre}${actif ? ' figurine--active' : ''}`}>
      <svg viewBox="-8 -8 120 164" preserveAspectRatio="xMidYMax meet" className="figurine__image" aria-hidden="true">
        <g className="figurine__decoupe">{image}</g>
        <g>{image}</g>
      </svg>
      <figcaption className="figurine__nom">
        {nom}
        {detail && <span className="figurine__detail">{detail}</span>}
        {vie && (
          <span className="figurine__vie" role="img" aria-label={`${vie.pv} points de vie sur ${vie.max}`}>
            <span style={{ width: `${Math.max(0, Math.min(100, (vie.pv / Math.max(1, vie.max)) * 100))}%` }} />
          </span>
        )}
      </figcaption>
    </figure>
  );
}

/* ===================== Décors des lieux ===================== */
/*
 * Décors du théâtre de papier, un par lieu de la carte. Chaque décor est une
 * pile de couches découpées, de la plus lointaine à la plus proche : le CSS
 * ajoute l'ombre portée entre elles. Dessinés dans un cadre de 1200 × 520,
 * le sol commence vers y = 420.
 */
interface Decor {
  ciel: [haut: string, bas: string];
  couches: ReactNode[];
}

const repete = (n: number, f: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => <g key={i}>{f(i)}</g>);

const sapin = (x: number, y: number, h: number, couleur: string) => (
  <path d={`M${x} ${y - h} L${x + h * 0.2} ${y - h * 0.62} H${x + h * 0.11} L${x + h * 0.28} ${y - h * 0.3} H${x + h * 0.14} L${x + h * 0.34} ${y} H${x - h * 0.34} L${x - h * 0.14} ${y - h * 0.3} H${x - h * 0.28} L${x - h * 0.11} ${y - h * 0.62} H${x - h * 0.2} Z`} fill={couleur} />
);

const maison = (x: number, y: number, l: number, h: number, mur: string, toit: string, lueur: string) => {
  const bas = y + h;
  return (
    <g>
      <rect x={x} y={y} width={l} height={h} fill={mur} />
      <path d={`M${x - 16} ${y + 4} L${x + l / 2} ${y - l * 0.52} L${x + l + 16} ${y + 4} Z`} fill={toit} />
      <path d={`M${x} ${y + 4} h${l} v7 h${-l} Z M${x} ${y + h * 0.48} h${l} v7 h${-l} Z M${x} ${y} h8 v${h} h-8 Z M${x + l - 8} ${y} h8 v${h} h-8 Z M${x + l / 2 - 4} ${y} h8 v${h * 0.5} h-8 Z`} fill="#3b2516" />
      <rect x={x + l * 0.16} y={y + h * 0.16} width={l * 0.2} height={h * 0.2} fill={lueur} />
      <rect x={x + l * 0.64} y={y + h * 0.16} width={l * 0.2} height={h * 0.2} fill={lueur} />
      <path d={`M${x + l * 0.36} ${bas} V${bas - h * 0.34} Q${x + l * 0.5} ${bas - h * 0.46} ${x + l * 0.64} ${bas - h * 0.34} V${bas} Z`} fill="#3b2516" />
    </g>
  );
};

const tronc = (x: number, l: number, couleur: string) => (
  <path d={`M${x - l} 520 Q${x - l * 0.4} 400 ${x - l * 0.5} 250 Q${x - l * 0.9} 130 ${x - l * 2.2} 60 L${x - l * 1.9} 50 Q${x - l * 0.6} 110 ${x - l * 0.2} 160 L${x - l * 0.3} -20 H${x + l * 0.5} L${x + l * 0.5} 190 Q${x + l * 1.2} 130 ${x + l * 2.6} 100 L${x + l * 2.7} 112 Q${x + l * 1.2} 170 ${x + l * 0.7} 270 Q${x + l * 0.6} 400 ${x + l * 1.3} 520 Z`} fill={couleur} />
);

const tour = (x: number, y: number, l: number, couleur: string, toit: string) => (
  <g>
    <path d={`M${x} ${y} h${l} v${460 - y} h${-l} Z`} fill={couleur} />
    <path d={`M${x - 7} ${y - 12} h${l + 14} v16 h${-(l + 14)} Z`} fill={couleur} />
    <path d={`M${x - 10} ${y - 10} L${x + l / 2} ${y - l * 1.15} L${x + l + 10} ${y - 10} Z`} fill={toit} />
    <path d={`M${x + l / 2 - 5} ${y + 46} v-16 q5 -9 10 0 v16 Z`} fill="#e8b65a" />
  </g>
);

const poutres = (couleur: string, poteaux: number[]) => (
  <g fill={couleur}>
    <path d="M0 0 H1200 V46 H0 Z" />
    {poteaux.map((x) => <path key={x} d={`M${x} 0 h34 V520 h-34 Z M${x + 34} 46 h46 L${x + 34} 104 Z M${x} 46 h-46 L${x} 104 Z`} />)}
  </g>
);

const foyer = (x: number, pierre: string, sombre: string) => (
  <g>
    <path d={`M${x - 120} 430 V210 L${x - 70} 150 V0 H${x + 70} V150 L${x + 120} 210 V430 Z`} fill={pierre} />
    <path d={`M${x - 132} 206 h264 v20 h-264 Z`} fill={sombre} />
    <path d={`M${x - 78} 430 V300 Q${x} 226 ${x + 78} 300 V430 Z`} fill="#1a0e08" />
    <g className="decor__lueur">
      <path d={`M${x - 52} 430 Q${x - 62} 372 ${x - 32} 344 Q${x - 26} 372 ${x - 14} 360 Q${x - 16} 320 ${x + 6} 292 Q${x + 10} 334 ${x + 26} 346 Q${x + 34} 332 ${x + 32} 320 Q${x + 60} 372 ${x + 50} 430 Z`} fill="#d9622b" />
      <path d={`M${x - 28} 430 Q${x - 34} 390 ${x - 12} 376 Q${x - 4} 392 ${x + 4} 352 Q${x + 34} 388 ${x + 26} 430 Z`} fill="#f2b84b" />
    </g>
  </g>
);

// Un dôme, puis des rameaux qui pendent à des hauteurs différentes.
const saule = (x: number, haut: number, couleur: string) => (
  <path
    d={`M${x - 150} ${haut + 120} Q${x - 130} ${haut} ${x} ${haut - 14} Q${x + 130} ${haut} ${x + 150} ${haut + 120} ${Array.from({ length: 15 }, (_, i) => `l-4 ${90 + ((i * 47) % 80)} q-8 22 -10 -10 L${x + 130 - i * 20} ${haut + 112}`).join(' ')} Z`}
    fill={couleur}
  />
);

const nuage = (x: number, y: number, e: number, couleur: string) => (
  <path d={`M${x} ${y} q${14 * e} ${-26 * e} ${44 * e} ${-16 * e} q${18 * e} ${-30 * e} ${54 * e} ${-10 * e} q${34 * e} ${-12 * e} ${42 * e} ${16 * e} q${22 * e} 0 ${20 * e} ${14 * e} H${x - 10 * e} q${-8 * e} 0 ${10 * e} ${-4 * e} Z`} fill={couleur} />
);

const decors: Record<string, Decor> = {
  'antre-dragon': {
    ciel: ['#2a0f0d', '#7a2a16'],
    couches: [
      <ellipse className="decor__halo" cx="620" cy="390" rx="430" ry="150" fill="#d9622b" opacity="0.7" />,
      // Le dragon, endormi au fond
      <>
        <path d="M250 430 Q300 300 470 290 Q560 210 700 262 Q850 250 930 350 Q1010 360 1060 320 Q1030 420 930 430 Z" fill="#4c1513" />
        <path d="M560 250 L520 90 L640 170 L700 70 L760 190 L880 120 L820 290 Z" fill="#380f0f" />
        <path d="M250 430 Q210 380 270 340 L300 296 L322 338 Q390 344 410 392 L390 430 Z" fill="#4c1513" />
        <path className="decor__lueur" d="M290 370 q16 -12 32 0 q-16 9 -32 0 Z" fill="#f2b84b" />
      </>,
      <path d="M0 0 H1200 V120 L1160 70 L1120 190 L1080 80 L1010 130 L980 60 L900 90 L860 40 L780 74 L730 30 L640 66 L560 28 L500 84 L430 40 L370 120 L320 60 L250 200 L210 90 L150 150 L100 80 L50 220 L0 130 Z" fill="#1c0b0a" />,
      <>
        <path d="M0 520 V380 L70 410 L120 340 L170 420 H1010 L1060 330 L1110 410 L1200 370 V520 Z" fill="#23100d" />
        <path className="decor__lueur" d="M330 520 Q420 458 560 468 Q700 480 780 452 L812 462 Q720 500 600 494 Q470 488 410 520 Z" fill="#d9622b" />
      </>,
    ],
  },
  'foret-sombre': {
    ciel: ['#1c332e', '#7f9c7c'],
    couches: [
      <circle cx="850" cy="110" r="52" fill="#c9d3b4" opacity="0.75" />,
      <>{repete(15, (i) => sapin(40 + i * 82, 430, 190 + ((i * 53) % 110), '#35574a'))}</>,
      <>{repete(6, (i) => tronc(90 + i * 210, 20, '#203a32'))}</>,
      <>{tronc(36, 40, '#101c19')}{tronc(1160, 44, '#101c19')}</>,
      <>
        <path d="M0 520 V424 Q160 398 330 424 T680 418 T1010 426 T1200 412 V520 Z" fill="#14231d" />
        <g className="decor__lueur">{repete(8, (i) => <g transform={`translate(${70 + i * 152} ${452 + ((i * 37) % 36)})`}><circle r="11" fill="#9b83e0" opacity="0.3" /><circle r="5" fill="#cbbcf5" /></g>)}</g>
      </>,
    ],
  },
  'pont-pierre': {
    ciel: ['#1f2b3a', '#7f8f96'],
    couches: [
      <>{nuage(110, 120, 1.5, '#8d9aa0')}{nuage(760, 90, 1.8, '#74838c')}</>,
      <path d="M0 360 L130 230 L260 320 L420 190 L590 330 L760 220 L930 320 L1060 240 L1200 330 V460 H0 Z" fill="#42545c" />,
      <>{repete(5, (i) => sapin(40 + i * 62, 400, 150 + ((i * 41) % 70), '#2d4143'))}{repete(5, (i) => sapin(930 + i * 62, 400, 150 + ((i * 31) % 80), '#2d4143'))}</>,
      <>
        <path className="decor__lueur" d="M440 450 Q600 270 760 450 Z" fill="#6cb6e6" opacity="0.75" />
        <path fillRule="evenodd" d="M0 330 Q600 190 1200 330 V470 H0 Z M420 470 Q430 300 600 296 Q770 300 780 470 Z M130 470 Q134 380 220 374 Q306 380 310 470 Z M890 470 Q894 380 980 374 Q1066 380 1070 470 Z" fill="#6d6a62" />
        <path d="M0 306 Q600 166 1200 306 V336 Q600 196 0 336 Z" fill="#8a867b" />
      </>,
      <>
        <path d="M0 520 V452 Q200 432 400 452 T800 450 T1200 446 V520 Z" fill="#22363f" />
        <path d="M120 476 h150 v4 h-150 Z M420 492 h210 v4 h-210 Z M800 474 h180 v4 h-180 Z" fill="#7f9aa3" opacity="0.6" />
      </>,
    ],
  },
  lac: {
    ciel: ['#16313a', '#7fb0ac'],
    couches: [
      <circle cx="330" cy="110" r="46" fill="#e7efe2" opacity="0.85" />,
      <path d="M0 330 L160 170 L290 270 L430 150 L560 280 L760 60 L900 50 L1050 220 L1200 130 V430 H0 Z" fill="#33565b" />,
      <>
        <path d="M762 62 H890 L906 400 H742 Z" fill="#cfe3e0" />
        <path d="M782 62 h9 l-6 338 h-12 Z M826 62 h8 l4 338 h-12 Z M864 62 h9 l12 338 h-12 Z" fill="#9cc3c1" />
        <path d="M690 150 L770 60 L752 400 H620 Z M885 56 L980 170 L1040 400 H900 Z" fill="#264347" />
      </>,
      <>
        <path d="M0 380 H1200 V520 H0 Z" fill="#2f6467" />
        <path d="M60 404 h250 v4 h-250 Z M420 424 h330 v4 h-330 Z M860 412 h220 v4 h-220 Z M200 448 h300 v4 h-300 Z M640 462 h320 v4 h-320 Z" fill="#9cc3c1" opacity="0.6" />
        <ellipse cx="824" cy="400" rx="140" ry="16" fill="#e7efe2" opacity="0.6" />
      </>,
      // Saules
      <>
        <path d="M60 520 Q92 380 70 250 L104 240 Q122 380 130 520 Z M1120 520 Q1104 390 1122 270 L1150 270 Q1160 400 1190 520 Z" fill="#1b2f2c" />
        {saule(90, 168, '#24443d')}{saule(1136, 190, '#24443d')}
        <path d="M0 520 V472 Q220 446 420 480 T820 486 T1200 466 V520 Z" fill="#1b2f2c" />
      </>,
    ],
  },
  forge: {
    ciel: ['#24140d', '#6e3418'],
    couches: [
      <>{repete(7, (r) => repete(13, (c) => <rect x={c * 100 - (r % 2) * 50 + 3} y={r * 62 + 3} width="94" height="56" fill={(r * 5 + c * 3) % 4 === 0 ? '#54301e' : '#482a1b'} />))}</>,
      <ellipse className="decor__halo" cx="600" cy="340" rx="300" ry="190" fill="#d9622b" opacity="0.5" />,
      foyer(600, '#5a5048', '#3a332e'),
      // Râtelier d'armes et soufflet
      <>
        <path d="M150 190 h250 v12 h-250 Z M150 300 h250 v12 h-250 Z" fill="#33200f" />
        {repete(4, (i) => <path d={`M${178 + i * 60} 330 v-150 l6 -20 l6 20 v150 Z M${168 + i * 60} 302 h32 v6 h-32 Z`} fill={i % 2 ? '#8d969d' : '#737c84'} />)}
        <path d="M790 400 L860 330 L980 320 L1010 400 Z" fill="#4a3020" /><path d="M790 400 h-40 v10 h40 Z M862 332 l-6 68 h10 l8 -70 Z M910 328 l0 72 h10 l2 -74 Z" fill="#8a6a48" />
        <path d="M830 200 h8 v110 h-8 Z M810 176 h48 v28 h-48 Z M904 206 h8 v104 h-8 Z M891 186 h34 v24 h-34 Z M968 200 h8 v110 h-8 Z M948 176 h48 v28 h-48 Z" fill="#737c84" />
      </>,
      poutres('#26160c', [96, 420, 746, 1070]),
      <path d="M0 520 V426 H1200 V520 Z M0 426 H1200 V434 H0 Z" fill="#2b190f" />,
    ],
  },
  taverne: {
    ciel: ['#2b190e', '#7a4a24'],
    couches: [
      <>{repete(16, (i) => <rect x={i * 76} y="0" width="72" height="430" fill={i % 3 === 0 ? '#5a3a20' : '#4f331c'} />)}</>,
      <>
        {repete(2, (i) => <g transform={`translate(${448 + i * 428} 120)`}><rect width="120" height="130" fill="#33200f" /><rect x="10" y="10" width="46" height="50" fill="#27405a" /><rect x="64" y="10" width="46" height="50" fill="#27405a" /><rect x="10" y="68" width="46" height="52" fill="#27405a" /><rect x="64" y="68" width="46" height="52" fill="#27405a" /></g>)}
        <path d="M600 160 h230 v10 h-230 Z M600 230 h230 v10 h-230 Z" fill="#33200f" />
        {repete(7, (i) => <path d={`M${612 + i * 31} 160 v-26 l6 -10 v-12 h8 v12 l6 10 v26 Z M${616 + i * 31} 230 v-24 h18 v24 Z`} fill={['#3f6b52', '#8a2f3f', '#a9762c'][i % 3]} />)}
      </>,
      foyer(260, '#75695c', '#4c443b'),
      // Comptoir, tonneaux, tables
      <>
        <path d="M640 330 H1130 V430 H640 Z" fill="#6b4425" /><path d="M622 314 H1148 V336 H622 Z" fill="#8d6038" />
        {repete(6, (i) => <path d={`M${664 + i * 80} 346 h62 v74 h-62 Z`} fill="#5a3a20" />)}
        {repete(3, (i) => <g transform={`translate(${720 + i * 130} 280)`}><rect width="26" height="34" fill="#a9762c" /><path d="M26 6 h12 v18 h-12" fill="none" stroke="#a9762c" strokeWidth="5" /><path d="M-3 2 q8 -12 15 -4 q10 -8 17 4 Z" fill="#f1e6d3" /></g>)}
      </>,
      poutres('#2b190e', [96, 400, 1070]),
      <>
        <path d="M0 520 V426 H1200 V520 Z" fill="#33200f" />
        <path d="M0 450 h1200 v3 h-1200 Z M0 482 h1200 v3 h-1200 Z" fill="#25160a" />
        <g transform="translate(60 360)"><path d="M0 0 Q-12 50 0 100 H84 Q96 50 84 0 Z" fill="#6b4425" /><path d="M-5 18 h94 v9 h-94 Z M-5 72 h94 v9 h-94 Z" fill="#2b190e" /></g>
        <g transform="translate(1050 360)"><path d="M0 0 Q-12 50 0 100 H84 Q96 50 84 0 Z" fill="#6b4425" /><path d="M-5 18 h94 v9 h-94 Z M-5 72 h94 v9 h-94 Z" fill="#2b190e" /></g>
      </>,
    ],
  },
  ruines: {
    ciel: ['#2a2f3d', '#b0805a'],
    couches: [
      <>{nuage(160, 130, 1.7, '#8a6f62')}{nuage(800, 100, 1.4, '#7a655e')}<circle cx="640" cy="210" r="58" fill="#e8b65a" opacity="0.8" /></>,
      <path d="M0 380 L180 290 L340 350 L520 260 L700 340 L900 250 L1200 360 V460 H0 Z" fill="#5c5450" />,
      // Arches brisées
      <>
        <path fillRule="evenodd" d="M200 440 V150 L240 120 L270 150 L310 110 L360 140 H520 L548 170 L600 150 V440 Z M262 440 V270 Q330 180 398 270 V440 Z M446 440 V290 Q500 220 548 290 V440 Z" fill="#7c7466" />
        <path fillRule="evenodd" d="M760 440 V200 L800 170 L840 206 L890 160 V100 L930 80 L960 120 V440 Z M806 440 V310 Q850 250 896 310 V440 Z" fill="#6c6558" />
        <path d="M200 240 h130 v5 h-130 Z M420 220 h180 v5 h-180 Z M760 280 h200 v5 h-200 Z M240 180 h5 v60 h-5 Z M470 170 h5 v50 h-5 Z M880 220 h5 v60 h-5 Z" fill="#514b41" />
      </>,
      // Lierre et colonnes
      <>
        <path d="M60 450 V170 L84 150 L110 176 L140 160 V450 Z M1040 450 V250 L1064 226 L1090 262 L1120 244 V450 Z" fill="#8d8474" />
        <path d="M50 440 h100 v20 h-100 Z M1030 440 h100 v20 h-100 Z" fill="#7c7466" />
        {repete(22, (i) => <ellipse cx={[66, 92, 78, 118, 104, 130, 1056, 1078, 1100, 1112, 560][i % 11] + ((i * 7) % 12)} cy={190 + ((i * 61) % 240)} rx="15" ry="10" fill={i % 2 ? '#4c6040' : '#3a4c33'} />)}
      </>,
      <>
        <path d="M0 520 V430 Q190 410 360 432 T760 424 T1200 426 V520 Z" fill="#3c3a2c" />
        <path d="M150 470 l34 -30 44 8 20 30 Z M690 490 l26 -28 46 4 14 26 Z M980 474 l40 -36 50 16 10 22 Z" fill="#6c6558" />
      </>,
    ],
  },
  'place-village': {
    ciel: ['#2c2740', '#d08a4c'],
    couches: [
      <>{nuage(140, 120, 1.4, '#9a6a5c')}{nuage(860, 96, 1.7, '#87606a')}</>,
      <path d="M0 330 L150 260 L300 310 L460 230 L640 300 L830 220 L1010 300 L1200 250 V450 H0 Z" fill="#5b4152" />,
      <>{maison(250, 280, 130, 160, '#a98960', '#6b3328', '#f2b84b')}{maison(540, 262, 150, 178, '#b5956a', '#59302b', '#f2b84b')}{maison(850, 286, 130, 154, '#a98960', '#6b3328', '#f2b84b')}</>,
      <>{maison(34, 226, 190, 214, '#c4a577', '#7c3a2a', '#f7cf74')}{maison(990, 220, 190, 220, '#c4a577', '#7c3a2a', '#f7cf74')}</>,
      // Guirlande de fanions
      <>
        <path d="M210 250 Q600 372 1004 246" fill="none" stroke="#2b190e" strokeWidth="3" />
        {repete(11, (i) => { const t = (i + 1) / 12; const x = 210 + 794 * t; const y = 250 + 4 * 59 * t * (1 - t); return <path d={`M${x - 11} ${y - 2} h22 l-11 26 Z`} fill={['#8a2f3f', '#d9a84e', '#3f6b52'][i % 3]} />; })}
      </>,
      <>
        <path d="M0 520 V432 H1200 V520 Z" fill="#5c4a3a" />
        {repete(3, (r) => repete(17, (c) => <ellipse cx={c * 76 + (r % 2) * 38} cy={450 + r * 28} rx="33" ry="10" fill={(r + c) % 3 ? '#6e5a46' : '#7b664f'} />))}
      </>,
    ],
  },
  chateau: {
    ciel: ['#24304a', '#c99a6a'],
    couches: [
      <>{nuage(90, 150, 1.6, '#7a7384')}{nuage(900, 120, 1.8, '#8c7d80')}</>,
      <path d="M0 400 L200 300 L420 360 L600 280 L820 350 L1020 270 L1200 350 V470 H0 Z" fill="#55506a" />,
      <>
        {tour(300, 190, 78, '#bdb3a0', '#3c4c70')}{tour(820, 190, 78, '#bdb3a0', '#3c4c70')}{tour(556, 110, 88, '#cfc6b3', '#3c4c70')}
        <path d="M598 12 V-30 L650 -16 L602 -4 Z" fill="#8a2f3f" />
      </>,
      <>
        <path d="M370 280 h24 v-22 h26 v22 h26 v-22 h26 v22 h26 v-22 h26 v22 h34 v-22 h26 v22 h34 v-22 h26 v22 h26 v-22 h26 v22 h26 v-22 h26 v22 h24 V460 H370 Z" fill="#a69c89" />
        <path d="M530 460 V356 Q600 290 670 356 V460 Z" fill="#2b2118" />
        {repete(6, (i) => <path d={`M${543 + i * 22} 330 h5 v130 h-5 Z`} fill="#5f6870" />)}
        <path d="M534 372 h132 v5 h-132 Z M532 414 h136 v5 h-136 Z" fill="#5f6870" />
        <path d="M440 300 h44 v84 l-22 18 l-22 -18 Z M716 300 h44 v84 l-22 18 l-22 -18 Z" fill="#8a2f3f" /><path d="M458 316 h8 v60 h-8 Z M734 316 h8 v60 h-8 Z M446 334 h32 v8 h-32 Z M722 334 h32 v8 h-32 Z" fill="#d9a84e" />
        {tour(150, 250, 96, '#948a78', '#33415f')}{tour(954, 250, 96, '#948a78', '#33415f')}
      </>,
      <>
        <path d="M0 520 V446 L120 430 L300 442 H900 L1080 430 L1200 446 V520 Z" fill="#4b4438" />
        <path d="M520 442 H680 L760 520 H440 Z" fill="#7d705c" />
      </>,
    ],
  },
  donjon: {
    ciel: ['#17120f', '#3d3228'],
    couches: [
      <>{repete(8, (r) => repete(13, (c) => <rect x={c * 100 - (r % 2) * 50 + 3} y={r * 56 + 3} width="94" height="50" fill={(r * 3 + c * 5) % 4 === 0 ? '#3f3830' : '#352f28'} />))}</>,
      <>{repete(3, (i) => <path d={`M${190 + i * 330} 440 V240 Q${270 + i * 330} 140 ${350 + i * 330} 240 V440 Z`} fill="#130e0b" />)}{repete(3, (i) => repete(5, (b) => <path d={`M${206 + i * 330 + b * 30} 190 h6 v250 h-6 Z`} fill="#5f6870" />))}</>,
      <>{repete(2, (i) => <g transform={`translate(${435 + i * 330} 250)`}><path d="M-5 0 h10 l-3 70 h-4 Z" fill="#6b4425" /><g className="decor__lueur"><circle cy="-14" r="46" fill="#d9622b" opacity="0.3" /><path d="M-13 2 Q-16 -22 0 -46 Q16 -22 13 2 Z" fill="#f2b84b" /></g></g>)}</>,
      <path d="M0 520 V430 H1200 V520 Z" fill="#241d17" />,
    ],
  },
};

/* ===================== Scène ===================== */
interface SceneTheatreProps {
  lieuId: string;
  lieuNom: string;
  description?: string;
  /** Les figurines posées sur le devant de la scène. */
  children: ReactNode;
}

const LIEUX_DE_TEST: Record<string, string> = { donjon_test: 'donjon' };

/** Le décor en papier découpé d'un lieu, seul. */
function DecorLieu({ lieuId, className }: { lieuId: string; className?: string }) {
  const ciel = useId();
  const decor = decors[LIEUX_DE_TEST[lieuId] ?? lieuId] ?? decors.donjon;

  return (
    <svg className={className} viewBox="0 0 1200 520" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id={ciel} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={decor.ciel[0]} />
          <stop offset="1" stopColor={decor.ciel[1]} />
        </linearGradient>
      </defs>
      <rect x="-600" y="-600" width="2400" height="1200" fill={`url(#${ciel})`} />
      {decor.couches.map((couche, i) => (
        <g key={i} className="theatre__couche">{couche}</g>
      ))}
    </svg>
  );
}

export function SceneTheatre({ lieuId, lieuNom, description, children }: SceneTheatreProps) {
  return (
    <section className="theatre" aria-label={`Scène : ${lieuNom}`}>
      <DecorLieu key={lieuId} lieuId={lieuId} className="theatre__decor" />

      <div className="theatre__figurines">{children}</div>

      {/* Cadre du castelet : rideaux et lambrequin */}
      <svg className="theatre__rideau theatre__rideau--gauche" viewBox="0 0 100 400" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 0 H92 Q70 130 34 210 Q20 240 26 270 Q14 340 18 400 H0 Z" />
        <path d="M18 0 H34 Q26 130 10 220 V0 Z M52 0 H70 Q52 120 22 200 Q44 110 52 0 Z" />
      </svg>
      <svg className="theatre__rideau theatre__rideau--droite" viewBox="0 0 100 400" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 0 H92 Q70 130 34 210 Q20 240 26 270 Q14 340 18 400 H0 Z" />
        <path d="M18 0 H34 Q26 130 10 220 V0 Z M52 0 H70 Q52 120 22 200 Q44 110 52 0 Z" />
      </svg>
      <svg className="theatre__lambrequin" viewBox="0 0 1200 60" preserveAspectRatio="none" aria-hidden="true">
        <path d={`M0 0 H1200 V26 ${Array.from({ length: 12 }, (_, i) => `q-50 44 -100 0`).join(' ')} Z`} />
      </svg>

      <header className="theatre__cartouche" title={description || undefined}>
        <h2>{lieuNom}</h2>
      </header>
    </section>
  );
}

/* ===================== Illustrations ===================== */
interface IllustrationProps {
  /** Adresse écrite dans la fiche de la base. Peut être vide ou pointer vers une image pas encore dessinée. */
  asset?: string;
  genre: GenreFigurine | 'lieu';
  /** Ce qui choisit le dessin de remplacement : classe d'un héros, id d'un lieu, sinon le nom. */
  modele: string;
  nom: string;
  /** Cadrer le visage d'un personnage plutôt que la figurine entière. */
  buste?: boolean;
  className?: string;
}

// Images absentes déjà constatées : on ne les redemande pas à chaque affichage.
const absentes = new Set<string>();

/** L'image de la base si elle existe, sinon la même chose en papier découpé. */
export function Illustration({ asset, genre, modele, nom, buste = false, className = '' }: IllustrationProps) {
  const [, redessiner] = useState(0);
  const classes = `illustration illustration--${genre} ${className}`;

  if (asset?.startsWith('/') && !absentes.has(asset)) {
    return (
      <img
        src={asset}
        alt={nom}
        className={classes}
        loading="lazy"
        onError={() => {
          absentes.add(asset);
          redessiner((n) => n + 1);
        }}
      />
    );
  }
  if (genre === 'lieu') {
    return <span className={classes} role="img" aria-label={nom}><DecorLieu lieuId={modele} /></span>;
  }
  const image = dessin(genre, modele);
  // Objets : dessinés en bas de leur cadre, on resserre la vue dessus.
  const vue = genre === 'objet' ? '4 62 92 96' : buste ? '14 6 72 72' : '-8 -2 116 158';
  return (
    <svg viewBox={vue} className={classes} role="img" aria-label={nom}>
      <g className="figurine__decoupe">{image}</g>
      <g>{image}</g>
    </svg>
  );
}