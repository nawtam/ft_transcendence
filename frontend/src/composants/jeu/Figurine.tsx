import type { ReactNode } from 'react';

/*
 * Figurines de papier découpé. Chaque dessin est posé deux fois : une première
 * fois en clair et épais (le bord du papier), puis avec ses couleurs.
 */

export type GenreFigurine = 'heros' | 'pnj' | 'monstre' | 'objet';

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

export function dessin(genre: GenreFigurine, modele: string): ReactNode {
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

export default function Figurine({ genre, modele, nom, detail, vie, actif = false }: FigurineProps) {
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
