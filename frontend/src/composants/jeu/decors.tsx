import type { ReactNode } from 'react';

/*
 * Décors du théâtre de papier, un par lieu de la carte. Chaque décor est une
 * pile de couches découpées, de la plus lointaine à la plus proche : le CSS
 * ajoute l'ombre portée entre elles. Dessinés dans un cadre de 1200 × 520,
 * le sol commence vers y = 420.
 */
export interface Decor {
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

export const decors: Record<string, Decor> = {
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
