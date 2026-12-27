import { Art, c, el, held, rc, shapes, sparkle, star, worn } from './mascot-art';

/**
 * The gadgets for beating an opponent the second time in a season (ERR-35, E-254): one per opponent of the season
 * 2026/27, each a thing of its own and not the gadget of the first win again (those are in mascot-opponents.ts).
 * Which opponent gives which, the backend says (`OpponentRewards`). Drawn like the others: hats, faces and what hangs
 * round the neck on the canvas of the octopus (its head from 22/12 to 98/84), what is held around the hand at 0/0,
 * a friend around 116/95, what sits on the stick around its upper end at 0/0, a background in its round frame.
 */
const INK = '#3b1a12';
const UP = 'translate(0 -14)';

const round = (n: number): number => Math.round(n * 100) / 100;

/** A fir as a dark shape: its foot at x/base, `high` units tall. */
function fir(x: number, base: number, high: number): string {
  const wide = high * 0.36;
  return `M${round(x - wide)} ${base}L${x} ${round(base - high)}L${round(x + wide)} ${base}z`;
}

/** The tufts of a feather boa along the neck, white and brown in turn. */
function boa(): string[] {
  const tufts: string[] = [];
  for (let i = 0; i <= 9; i++) {
    const t = i / 9;
    const x = round(26 + 68 * t);
    const y = round(78 + 34 * t * (1 - t));
    tufts.push(`o ${i % 2 ? '#a0522d' : '#f8f9fa'} ${el(x, y, 5.6, 4.8)}`, `l1 ${i % 2 ? '#f3d9b1' : '#adb5bd'} M${round(x - 2.6)} ${round(y + 1)}q2.6 2.4 5.2 0`);
  }
  return tufts;
}

export const SECOND_WIN_HATS = {
  // Chilis Rümlang-Regensdorf, «Entschärft»: where the chilies come from
  SOMBRERO: worn('Sombrero', 'o #e9b949 M38 25C38 2 50-12 60-12s22 14 22 37q-22 6-44 0z', 'l4.5 #e03131 M39.5 18q20.5 6 41 0',
    'l1.3 #ffffff M42 18.4l4 2.6 4-1.8 4 2.4 4-1.8 4 1.8 4-2.4 4 1.8 4-2.6', 'o #f2c94c M2 22q4 14 58 14t58-14l-6-4q-8 8-52 8t-52-8z',
    `f #e03131 ${c(18.5, 28.2, 1.9)}${c(60, 31, 1.9)}${c(101.5, 28.2, 1.9)}`, `f #2f9e44 ${c(38, 30.5, 1.9)}${c(82, 30.5, 1.9)}`),
  // UH Appenzell II, «Geheimrezept geknackt»: the hat of the herdsmen of the Alpstein, with flowers and ribbons
  HERDSMAN_HAT: worn('Sennenhut', 'l2.4 #e03131 M83 22q6 6 4 14', 'l2.4 #ffd43b M81 23q3 7 0 13',
    'o #212529 M36 24V8q0-5 5-5h38q5 0 5 5v16z', 'l4.5 #e03131 M37 17.5h46', `f #ffd43b ${c(47, 17.5, 2.6)}`, `f #ffffff ${c(60, 17.5, 2.6)}`,
    `f #74c0fc ${c(73, 17.5, 2.6)}`, `f #f08c00 ${c(47, 17.5, 1)}${c(60, 17.5, 1)}${c(73, 17.5, 1)}`,
    'o #212529 M12 24q48 14 96 0l-4-4q-44 9-88 0z'),
  // UHC JW Sursee 86 II, «Gruess a d Nochbere»: the cap of the garden gnome next door, with a flower from over the fence
  GNOME_CAP: worn('Zwergenmütze', 'o #e03131 M26 30C28 10 44-4 62-18q-3 10 4 17 18 12 28 31z', 'l1.6 #ff8787 M38 16q8-12 17-21 | op=0.8',
    'l4.5 #a51111 M28.5 28h63', `o #ffffff ${star(80, 26.5, 4.6, 7, 0.6)}`, `f #ffd43b ${c(80, 26.5, 1.5)}`),
} satisfies Record<string, Art>;

export const SECOND_WIN_GLASSES = {
  // UHCevi Gossau, «Gos-Down»: for whoever goes down, a mask and a snorkel
  DIVING_MASK: worn('Taucherbrille', 'l5 #212529 M23 48h74', `l7 ${INK} M95 8v50q0 12-14 10`, 'l4.5 #ffd43b M95 8v50q0 12-14 10',
    'l4.5 #ff922b M95 8v8', 'b3.5 #74c0fc8c #1864ab M32 37h56a7 7 0 0 1 7 7v6a10 10 0 0 1-10 10H70l-10-6-10 6H35a10 10 0 0 1-10-10v-6a7 7 0 0 1 7-7z',
    'l2.5 #ffffff M36 43q8-3 14-3 | op=0.7', `f #e7f5ff ${c(101, 2, 2)} | fx=rise`, `f #e7f5ff ${c(98, -3, 1.4)} | fx=rise | wait=-1`),
} satisfies Record<string, Art>;

export const SECOND_WIN_NECKS = {
  // Wild Goose, «Gansabhouet»: the red cloak that goes with the sun mask of the «Gansabhauet»
  RED_CLOAK: worn('Roter Mantel', 'o #e03131 M24 75q36 16 72 0l6 22q-8 6-14 2-6 6-13 2-6 5-15 2-9 3-15-2-7 4-13-2-6 4-14-2z',
    'l1.2 #a51111 M40 88l-3 11M50 91l-2 10M70 91l2 10M80 88l3 11 | op=0.7', 'l3 #ff8787 M27 78q33 15 66 0 | op=0.9',
    `o #ffd43b ${c(60, 88, 4.4)}`, `f #f08c00 ${star(60, 88, 3, 8, 0.5)}`),
  // UH Eagles Sementina, «Flügel gestutzt»: what was clipped, worn as a boa
  FEATHER_BOA: worn('Federboa', 'o #f8f9fa M88 82q9 6 6 21-7-5-10-17z', `f ${INK} M94 103q-3.4-2.4-4.6-6.4l5-1z`, ...boa()),
  // Unihockey Ruswil, «Mer hend die schönste Chüeh!»: the bell of the most beautiful cow, on its embroidered strap
  COW_BELL: worn('Treichel', `l9 ${INK} M27 78q33 17 66 0`, 'l6.4 #343a40 M27 78q33 17 66 0', 'l2 #e03131 M27 78q33 17 66 0 | dash=3 7',
    'l2.2 #ffffff M30.5 79.6q29.5 14 59 0 | dash=0.5 10', `o #b07d00 ${rc(56, 85, 8, 4.4, 1.6)}`,
    'o #e6a700 M52 89h16l4.4 15q-12.4 5-24.8 0z | fx=nod | at=60px 87px', 'l1.4 #fff3bf M55.4 92l-2.4 9 | op=0.8 | fx=nod | at=60px 87px',
    `f #a0522d ${c(60, 107.4, 2.3)} | fx=nod | at=60px 87px`),
} satisfies Record<string, Art>;

export const SECOND_WIN_HANDS = {
  // I. M. Davos-Klosters, the Iron Marmots, «Murmeli ausgestopft»: what pulls iron
  MAGNET: held('Hufeisenmagnet', UP, `l8.4 ${INK} M-8-21V-2a8 8 0 0 0 16 0V-21`, 'l5.4 #e03131 M-8-21V-2a8 8 0 0 0 16 0V-21',
    'l5.4 #dee2e6 M-8-21v4M8-21v4', 'l1.2 #ffffff M-9.6-12v8 | op=0.6', 'l1.3 #ffd43b M-11-27l-2-3.4M-8-28.5v-4M-5-27l2-3.4 | fx=glow',
    'l1.3 #ffd43b M5-27l-2-3.4M8-28.5v-4M11-27l2-3.4 | fx=glow | wait=-0.6'),
  // UHC Winterthur United, «Disunited»: what burst the chain
  BOLT_CUTTER: held('Bolzenschneider', 'translate(0 -10) rotate(-14)', `l6.4 ${INK} M-1-14L-7.2 7M1-14L7.2 7`, 'l4 #868e96 M-1-14L-7.2 7M1-14L7.2 7',
    'l5 #e03131 M-4.4-2.4L-7.2 7M4.4-2.4L7.2 7', 'o #868e96 M-3-17q-4.6-6-1.6-12l3.6 6z', 'o #868e96 M3-17q4.6-6 1.6-12l-3.6 6z',
    `o #ced4da ${c(0, -15.6, 3.4)}`, `f ${INK} ${c(0, -15.6, 1)}`, `f #ffd43b ${sparkle(0, -32, 3.4)} | fx=glow`),
  // Vipers InnerSchwyz, «Entgiftet»: a flask of the antidote
  ANTIDOTE: held('Gegengift', 'translate(0 -6)', 'o #e7f5ff M-4-28h8v9q8 4 8 12a12 11 0 0 1-24 0q0-8 8-12z',
    'f #51cf66 M-11-5a11 9.4 0 0 0 22 0q-5.5-3-11 0t-11 0z', `f #d3f9d8 ${c(-4, 0, 1.6)}${c(4.6, 1.4, 1.1)}`, `f #8ce99a ${c(1, -11, 1.3)} | fx=rise`,
    `f #ffffff ${rc(-5, -4.6, 10, 6.6, 1)} | op=0.92`, 'l1.5 #e03131 M0-3.4v4.2M-2.1-1.3h4.2', 'l1.2 #ffffff M-8.8-10q-1.6 3-1 6 | op=0.7',
    `o #c98a5a ${rc(-3.6, -33, 7.2, 6, 1.2)}`),
  // HC Weggis-Küssnacht, «Gute Nacht, Küssnacht»: the candle on the way to bed
  BEDTIME_CANDLE: held('Gutenachtkerze', UP, `l2.4 #1c7ed6 ${c(14.5, 3.5, 3)}`, 'o #74c0fc M-12 2h24q-2 6-12 6t-12-6z', `o #fff3bf ${rc(-3.5, -18, 7, 20, 1)}`,
    'l1.6 #ffe066 M-1.4-17.4v6', `l1.2 ${INK} M0-18v-3.4`, 'o #ff922b M0-34q6 6 4 10.4a4 4 0 0 1-8 0Q-6-28 0-34z | fx=glow',
    'f #ffd43b M0-28.4q3 3 2 5.2a2 2 0 0 1-4 0Q-3-25.4 0-28.4z', `f #fff3bf ${sparkle(11, -30, 2.6)} | fx=glow | wait=-0.6`),
  // UHC Pinguin Schötz, «Aufs Glatteis geführt»: for whoever is led onto the ice
  ICE_SKATE: held('Schlittschuh', 'translate(0 -12) rotate(-10)', 'l1.6 #868e96 M-6 1v4.4M8 1v4.4', 'l2.2 #ced4da M-12 6h24q4 0 5-3.4',
    'o #ffffff M-9-22h9v10q8 1 12 6v6h-21z', `f #74c0fc ${rc(-9, -22, 9, 4.4)}`, 'l1.1 #1c7ed6 M-2-15l3 1.6M0-11l4 1.6M3-7.6l4 1.2',
    'l2 #868e96 M-9.5.4h22', `f #e7f5ff ${sparkle(17, 9, 2.8)} | fx=glow`),
} satisfies Record<string, Art>;

export const SECOND_WIN_TOPPERS = {
  // Legion Wasserschloss, «Veni, vidi, vici»: the eagle of the legion, and the stick is its standard
  LEGION_EAGLE: {
    name: 'Legionsadler',
    shapes: shapes('o #ffd43b M-2.5-15q-8-1-13-9 3 0 5 1-1-3-1-5 6 3 9.5 9z', 'o #ffd43b M2.5-15q8-1 13-9-3 0-5 1 1-3 1-5-6 3-9.5 9z',
      `o #ffd43b ${el(0, -14.6, 3.4, 5)}`, `o #ffd43b ${c(0, -21.6, 2.8)}`, 'f #f08c00 M-2.4-21.6l-3.4 1 3 1.4z', `f ${INK} ${c(-0.6, -22.2, 0.7)}`,
      `o #e03131 ${rc(-8, -9, 16, 6, 1)}`, 'l1 #ffd43b M-5-6h10', `f #ffffff ${sparkle(10, -28, 2.6)} | fx=glow`),
  },
} satisfies Record<string, Art>;

export const SECOND_WIN_FRIENDS = {
  // ESV Eschenbach, «Bachab»: it floats down the creek after the paper boat
  RUBBER_DUCK: {
    name: 'Badeente',
    shapes: shapes('o #ffd43b M126 96.4l5.4-5.4-1 8.4z', `o #ffd43b ${el(118, 99, 10, 6.4)}`, `o #ffd43b ${c(110, 90.5, 6)}`,
      'o #ff922b M105 90.2l-6.4 1.3 6.4 2.7z', `f ${INK} ${c(108.6, 88.8, 1.1)}`, `f #ffffff ${c(108.2, 88.4, 0.4)}`,
      'l1.3 #f08c00 M115.6 98q4 4 8 0', 'l1.4 #74c0fc M103 106.4q3-2 6 0t6 0 6 0 6 0 | op=0.85'),
  },
  // Red Devils March-Höfe, «Exorzist»: a devil ray, tamed, with the tail of a little devil
  DEVIL_RAY: {
    name: 'Teufelsrochen',
    shapes: shapes('l1.5 #a51111 M125 95q5 1.4 7.6-3', 'f #a51111 M131.2 92.6l2.6-4.8 1.8 5.2z',
      'o #e03131 M104 93.4q-4.4-1.4-5.4-5.2 3.8 0 6.6 3z', 'o #e03131 M104 96.6q-4.4 1.4-5.4 5.2 3.8 0 6.6-3z',
      'o #e03131 M103 95q8-3 13-12.5 4 8.5 10 12.5-6 4-10 12.5-5-9.5-13-12.5z', 'f #ff8787 M109 95q4.6-1.6 7-6 2 4 5 6-3 2-5 6-2.4-4.4-7-6z | op=0.7',
      `f #ffffff ${c(107.6, 93.2, 1.7)}`, `f ${INK} ${c(107.2, 93.2, 0.9)}`, `l0.9 ${INK} M105.2 96.6q1.6 1.2 3 .2`),
  },
} satisfies Record<string, Art>;

export const SECOND_WIN_BACKGROUNDS = {
  // Black Creek Schwarzenbach, «Wir sind die Häuptlinge»: the black creek at nightfall, between the firs, with fireflies
  BLACK_CREEK: {
    name: 'Schwarzer Bach',
    background: {
      fill: 'linear-gradient(#16213e 0%, #3a4f7a 32%, #e8a87c 44%, #2d6a4f 44%, #1b4332 100%)',
      shapes: shapes(`f #fff3bf ${c(18, -6, 8)} | fx=glow`, `f #fff3bf ${sparkle(46, -12, 2.2)} | fx=glow | wait=-0.5`,
        `f #fff3bf ${sparkle(84, -4, 1.8)} | fx=glow | wait=-1.1`, `f #fff3bf ${sparkle(116, 8, 2)} | fx=glow`,
        `f #14342b ${fir(-4, 44, 36)}${fir(8, 44, 27)}${fir(20, 43, 18)}${fir(126, 43, 22)}`,
        'f #0b0f1a M100 40q6 12-2 24q-8 14 4 28q8 12 0 26h30V62q-10-8-12-22z',
        'l1.4 #74c0fc M106 52h8M104 70h14M110 90h16M108 108h18 | op=0.45', `f #fff3bf ${el(117, 80, 4.4, 1.4)} | op=0.5 | fx=glow`,
        `f #1b4332 ${fir(0, 118, 40)}${fir(14, 120, 30)}`, `f #495057 ${el(96, 98, 4, 2)}${el(99, 60, 2.6, 1.4)}`,
        `f #d8f5a2 ${c(12, 62, 1.4)} | fx=glow`, `f #d8f5a2 ${c(102, 78, 1.3)} | fx=glow | wait=-0.7`,
        `f #d8f5a2 ${c(20, 96, 1.2)} | fx=glow | wait=-1.3`, `f #d8f5a2 ${c(92, 110, 1.2)} | fx=glow | wait=-0.3`),
    },
  },
  // Unihockey Limmattal, «Talfahrt»: the cabin on its way down into the valley
  CABLE_CAR: {
    name: 'Gondelbahn',
    background: {
      fill: 'linear-gradient(#74c0fc 0%, #d0ebff 45%, #f1f8ff 100%)',
      shapes: shapes(`f #ffd43b ${c(118, -8, 9)} | fx=glow`, 'f #a5d8ff M-12 52l22-32 14 16 12-10 20 26z | op=0.85',
        'f #a5d8ff M84 48l16-24 10 12 12-14 12 20v10z | op=0.85', 'f #ffffff M10 20l5.4 7.8-4.4-1.4-4.6 4zM100 24l4.4 6.4-4-1.2-3.4 3.2z',
        'f #ffffff M-12 44q40 6 70 34t74 30v12H-12z', 'l1.4 #d0ebff M-8 60q30 6 52 28M96 92q8 6 6 14 | op=0.95',
        `f #2f9e44 ${fir(0, 80, 18)}${fir(12, 90, 14)}${fir(-6, 96, 16)}`, 'l2.4 #868e96 M8 2v46M4 3h8', 'l1.2 #495057 M-12-6L132 52',
        'l1.4 #495057 M24 8.5v5', `o #e03131 ${rc(16, 13.5, 16, 12, 3)}`, `f #e7f5ff ${rc(18.5, 15.5, 11, 5, 1)}`, 'l1.2 #ffffff M16.8 22.9h14.4',
        `f #a0522d ${rc(108, 100, 8, 6)}${rc(120, 104, 7, 5)}`, 'f #e03131 M106.5 100l5.5-5 5.5 5zM118.6 104l4.9-4.4 4.9 4.4z'),
    },
  },
} satisfies Record<string, Art>;
