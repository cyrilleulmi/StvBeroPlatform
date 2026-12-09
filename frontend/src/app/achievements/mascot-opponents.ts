import { Art, c, el, held, rc, shapes, sparkle, star, worn } from './mascot-art';

/**
 * The gadgets for beating an opponent of this season (ERR-35): one per opponent of «Damen KF 1. Liga» and of
 * «Damen KF 3. Liga II», each a wink at the opponent or at the name the team gave the win. Which opponent gives
 * which, the backend says. Hats, faces and what hangs round the neck are drawn on the canvas of the octopus (its head
 * from 22/12 to 98/84), what is held around the hand at 0/0, the friend around 116/95.
 */
const INK = '#3b1a12';
const UP = 'translate(0 -14)';
const NONE = '';

const round = (n: number): number => Math.round(n * 100) / 100;

/**
 * The feathers of a headdress: a dense fan over the head in two rows, the middle ones the longest, white with a
 * coloured tip. The short row behind fills the gaps of the long one.
 */
function feathers(): string[] {
  const at = (degrees: number, r: number, aside = 0): string => {
    const a = (degrees * Math.PI) / 180;
    return `${round(60 + r * Math.sin(a) + aside * Math.cos(a))} ${round(52 - r * Math.cos(a) + aside * Math.sin(a))}`;
  };
  const row = (turns: number[], long: number, wide: number, colours: [string, string]): string[] =>
    // From the outside in, so that the middle ones lie on top
    [...turns]
      .sort((a, b) => Math.abs(b) - Math.abs(a))
      .flatMap((turn, i) => {
        const tip = long - Math.abs(turn) * 0.14;
        const leaf = (from: number, w: number): string =>
          `M${at(turn, from)}Q${at(turn, (from + tip) / 2, w)} ${at(turn, tip)}Q${at(turn, (from + tip) / 2, -w)} ${at(turn, from)}z`;
        return [`o #f8f9fa ${leaf(30, wide)}`, `f ${colours[i % 2]} ${leaf(tip - 12, wide * 0.55)}`, `l1 #adb5bd M${at(turn, 34)}L${at(turn, tip - 11)}`];
      });
  return [
    ...row([-84, -70, -56, -42, -28, -14, 0, 14, 28, 42, 56, 70, 84].map((turn) => turn + 7).slice(0, 12), 58, 6, ['#212529', '#f08c00']),
    ...row([-84, -70, -56, -42, -28, -14, 0, 14, 28, 42, 56, 70, 84], 69, 6.6, ['#e03131', '#1c7ed6']),
  ];
}

/** A link of a chain, turned by `degrees`: a ring of metal with a dark edge. */
function link(x: number, y: number, degrees: number): string[] {
  const turned = `t=rotate(${degrees} ${x} ${y})`;
  return [`l5.6 ${INK} ${el(x, y, 5.8, 3.5)} | ${turned}`, `l2.8 #ced4da ${el(x, y, 5.8, 3.5)} | ${turned}`];
}

/** The leaves of a laurel wreath: two branches round the head that almost meet at the top. */
function laurel(): string {
  const at = (degrees: number, r: number): string => {
    const a = (degrees * Math.PI) / 180;
    return `${round(60 + r * Math.cos(a))} ${round(42 - r * Math.sin(a))}`;
  };
  let d = '';
  for (let i = 0; i < 6; i++) {
    for (const [from, step] of [[196 - i * 16, -1], [-16 + i * 16, 1]]) {
      d += `M${at(from, 38)}Q${at(from + step * 7, 47)} ${at(from + step * 17, 39)}Q${at(from + step * 8, 34)} ${at(from, 38)}z`;
    }
  }
  return d;
}

export const OPPONENT_HATS = {
  // ESV Eschenbach, «Bachab»: what goes down the creek
  PAPER_BOAT: worn('Papierschiffli', 'o #f1f3f5 M47 19L60-7 73 19z', 'l1.2 #adb5bd M60-7v26', 'o #ffffff M33 18h54L76 31H44z',
    'l2.2 #4dabf7 M28 33q5-4 10 0t10 0 10 0 10 0 10 0 10 0 4-1'),
  // Legion Wasserschloss, «Veni, vidi, vici»
  LAUREL_WREATH: worn('Lorbeerkranz', `o #51cf66 ${laurel()}`, `f #ffd43b ${c(60, 6, 2.6)} | fx=glow`),
  // Red Devils March-Höfe, «Exorzist»: the horns stay as a souvenir
  DEVIL_HORNS: worn('Teufelshörnli', 'o #e03131 M35 27c-7-10-5-23 4-30 0 11 4 17 13 21z', 'o #e03131 M85 27c7-10 5-23-4-30 0 11-4 17-13 21z',
    'l1.4 #ffa8a8 M36 6q-2 7 1 13M84 6q2 7-1 13 | op=0.8'),
  // UH Eagles Sementina, «Flügel gestutzt»
  EAGLE_FEATHER: worn('Adlerfeder', 'o #f8f9fa M80 30q-11-22 3-44 11 22 3 44z', 'f #3b1a12 M83-14q7 9 6.6 18.6l-12.6.4q-1-10 6-19z',
    'l1.2 #868e96 M83 30V-8', 'l5.5 #a0522d M25 39q35-17 70 0', `f #e03131 ${c(42, 31.6, 2)}${c(60, 29.6, 2)}${c(78, 31.6, 2)}`),
  // Black Creek Schwarzenbach, «Wir sind die Häuptlinge»: a headdress of feathers over a band of beads
  FEATHER_HEADDRESS: worn('Federschmuck', ...feathers(), 'o #a0522d M24 40q36-19 72 0l1.5 8q-37.5-19-75 0z',
    `f #ffd43b ${c(36, 36.4, 2.2)}${c(60, 32.4, 2.2)}${c(84, 36.4, 2.2)}`, `f #1c7ed6 ${c(48, 33.6, 2.2)}${c(72, 33.6, 2.2)}`,
    `o #e03131 ${c(25.5, 46, 4.4)}`, `o #e03131 ${c(94.5, 46, 4.4)}`),
} satisfies Record<string, Art>;

export const OPPONENT_GLASSES = {
  // Wild Goose, «Gansabhouet»: the golden sun of the «Gansabhauet», as big as the head
  SUN_MASK: worn('Sonnenmaske', `o #f08c00 ${star(60, 49, 46, 14, 0.77)}`, `o #ffd43b ${c(60, 49, 35)}`,
    `f ${INK} ${el(47, 45, 4.6, 5.8)}${el(73, 45, 4.6, 5.8)}`, `l2.6 ${INK} M45 60q15 11 30 0`, `f #ff922b ${c(37, 57, 4.2)}${c(83, 57, 4.2)} | op=0.7`),
  // HC Weggis-Küssnacht, «Gute Nacht, Küssnacht»; the lake at night is its background, below
  GOODNIGHT_KISS: worn('Gutenachtkuss', 'f #e64980 M78 68q3.4-5 7-1.4 3.6-3.6 7 1.4-3.4 6.4-7 6.4T78 68z | t=rotate(-14 85 69)',
    'l1.1 #a61e4d M79.4 68.2q5.6 2.4 11.2 0 | t=rotate(-14 85 69)'),
} satisfies Record<string, Art>;

/** A paddle steamer with its lights on, its bow at x/y on the water line, `k` times as big; it steams to the left. */
function steamer(x: number, y: number, k: number): string[] {
  const at = (dx: number, dy: number): string => `${round(x + dx * k)} ${round(y + dy * k)}`;
  const box = (dx: number, dy: number, w: number, h: number): string => rc(round(x + dx * k), round(y + dy * k), round(w * k), round(h * k));
  const windows = [9, 13, 21.5, 25.5].map((dx) => box(dx, -11.4, 2, 2)).join('');
  return [
    `f #e03131 M${at(2, -4.5)}L${at(36, -4.5)}L${at(33.4, 0)}L${at(5.5, 0)}z`, `f #ffffff M${at(0, -8)}L${at(38, -8)}L${at(36, -4.5)}L${at(2, -4.5)}z`,
    `f #f1f3f5 ${box(7, -12.4, 22, 4.4)}`, `f #212529 ${box(16, -19.5, 4, 7.2)}`, `f #e03131 ${box(16, -18, 4, 1.8)}`, `f #ffd43b ${windows} | fx=glow`,
    `f #dee2e6 ${c(round(x + 19 * k), round(y - 24 * k), round(2.2 * k))} | op=0.6 | fx=rise`,
    `f #dee2e6 ${c(round(x + 22 * k), round(y - 29 * k), round(2.8 * k))} | op=0.45 | fx=rise | wait=-1.2`,
    `l1 #ffffff M${at(-4, 1.5)}L${at(40, 1.5)} | op=0.5`,
  ];
}

/** Stars of a night sky, each a small sparkle that glows. */
function stars(...spots: [number, number, number][]): string[] {
  return spots.map(([x, y, r], i) => `f #fff3bf ${sparkle(x, y, r)} | fx=glow | wait=${round(-0.5 * i)}`);
}

export const OPPONENT_BACKGROUNDS = {
  // HC Weggis-Küssnacht, «Gute Nacht, Küssnacht»: the Vierwaldstättersee as the night falls, seen from Küssnacht:
  // the Rigi on the left, the Pilatus far off on the right, a steamer with its lights on, the moon in the water
  LAKE_LUCERNE: {
    name: 'Vierwaldstättersee',
    background: {
      fill: 'linear-gradient(#141c3d 0%, #2f3f8f 30%, #7048a8 46%, #f08c5a 57%, #1b4f8f 57%, #0b2a52 100%)',
      shapes: shapes(
        `f #fff3bf ${c(98, 6, 10)} | fx=glow`, `f #141c3d ${c(102.5, 3.5, 8.6)} | op=0.55`,
        ...stars([6, -8, 2.6], [30, 4, 1.8], [52, -12, 2.2], [72, 10, 1.6], [122, 24, 2], [14, 22, 1.5]),
        // The far range with the Pilatus, then the Rigi in front, both with a little snow
        'f #4a4f9c M52 58l12-14 7 6 9-17 6 9 5-7 9 13 8-6 22 16z | op=0.9',
        'f #e7f5ff M80 33l3.4 6.4-3-1.6-3 3.4zM91 35l2.8 5-2.6-1.2z | op=0.85',
        'f #27306e M-12 58l10-12 9 3 13-21 10 9 8-4 12 13 12 6 12 6z',
        'f #e7f5ff M20 28l4.6 7.4-4-2-3.8 4.2zM38 37l3 4.2-3-.8z | op=0.85',
        // The shore with the lights of the village
        'f #101a3f M-12 58q26-5 50-2t46 1 48-1v4H-12z',
        `f #ffd43b ${c(8, 56.4, 0.9)}${c(14, 56, 0.9)}${c(21, 56.6, 0.9)}${c(47, 56.6, 0.9)}${c(96, 56.4, 0.9)}${c(110, 56.8, 0.9)} | fx=glow`,
        // The water: the light of the moon and of the evening on it
        'l2.4 #f08c5a M-12 61h144 | op=0.35', 'l1.6 #fff3bf M90 64h18M93 69h13M96 74.5h8M97 80h5 | op=0.55',
        'l1.4 #74c0fc M-6 72h20M22 84h26M58 96h30M96 108h26M-4 100h18 | op=0.3',
        // The steamer, at the side where the octopus does not stand in front of it
        ...steamer(97, 62, 0.62),
      ),
    },
  },
} satisfies Record<string, Art>;

export const OPPONENT_NECKS = {
  // UHC Winterthur United, «Disunited»: a heavy chain, burst in the middle
  BROKEN_CHAIN: worn('Gesprengte Kette', ...link(30, 77, 48), ...link(37.5, 84.5, 36), ...link(46.5, 90, 20), ...link(90, 77, -48),
    ...link(82.5, 84.5, -36), ...link(73.5, 90, -20), `l5.6 ${INK} M52.5 96.5q.5-6 5.5-5.2M67.5 96.5q-.5-6-5.5-5.2`,
    'l2.8 #ced4da M52.5 96.5q.5-6 5.5-5.2M67.5 96.5q-.5-6-5.5-5.2', `f #ffd43b ${sparkle(60, 97, 5.2)} | fx=glow`,
    'l1.5 #ffd43b M55.5 102l-1.6 3M60 103.5v3.4M64.5 102l1.6 3'),
  // Vipers InnerSchwyz, «Entgiftet»: it only wants to cuddle
  TAME_VIPER: worn('Zahme Viper', `l2.6 #69db7c M27 79q-5-3-5.5-8`, `l9 ${INK} M26 79q34 19 68 0`, 'l6.4 #69db7c M26 79q34 19 68 0',
    'l6.4 #2f9e44 M26 79q34 19 68 0 | dash=4 9', `o #69db7c ${el(97, 77, 6.4, 4.8)}`, `f ${INK} ${c(98.6, 75.6, 1.1)}`,
    'l1.1 #e03131 M103 77.6l4-1.8M103 77.6l4.2 1.2'),
} satisfies Record<string, Art>;

export const OPPONENT_HANDS = {
  // Chilis Rümlang-Regensdorf, «Entschärft»: the fuse is cut
  DEFUSED_CHILI: held('Entschärfte Chili', UP, 'o #e03131 M-8-8q10-5 14 5t-4 20q1-10-6-14t-4-11z', 'l1.3 #ffffff M-3-6q6 0 6.5 8 | op=0.6',
    'l2.8 #2f9e44 M-7-8q-2-5 1.5-8.5', 'l1.5 #868e96 M-5.5-16.5q3-5 7-3', 'l1.5 #868e96 M5-17.5l3.5 2.5 | dash=1.2 2'),
  // I. M. Davos-Klosters, «Murmeli ausgestopft»
  PLUSH_MARMOT: held('Stoff-Murmeli', UP, `o #a9744f ${c(-5, -15, 2.6)}`, `o #a9744f ${c(5, -15, 2.6)}`, `o #a9744f ${el(0, 5, 8.5, 10)}`,
    `f #f3d9b1 ${el(0, 6, 4.8, 6.4)}`, `l1 ${INK} M0 1v10 | dash=1.5 1.5`, `o #c98a5a ${c(0, -9, 7.4)}`, `f ${INK} ${c(-2.8, -10.4, 1.2)}${c(2.8, -10.4, 1.2)}`,
    `f ${INK} ${el(0, -7.4, 1.4, 1)}`, `f #ffffff ${rc(-1.6, -6, 3.2, 3.2, 0.6)}`, `l0.8 ${INK} M0-6v3.2`),
  // UH Appenzell II, «Geheimrezept geknackt»: the recipe with its seal broken; the cheese swims along as a friend
  SECRET_RECIPE: held('Geheimrezept', 'translate(-2 -16) rotate(-8)', `o #fff3bf ${rc(-9, -13, 18, 25, 1.5)}`,
    'l1.2 #adb5bd M-5.5-7h11M-5.5-3h11M-5.5 1h7', `o #f3d9b1 ${rc(-11, -16, 22, 4.4, 2.2)}`, `o #f3d9b1 ${rc(-11, 10, 22, 4.4, 2.2)}`,
    `o #e03131 ${c(4.4, 6, 3.6)}`, 'l1 #ffffff M3 3.6l1.6 2.4-1.2 2.4'),
  // UHCevi Gossau, «Gos-Down»
  DOWN_SIGN: held('Abwärtspfeil', NONE, 'l3 #868e96 M0 6V-12', `o #1c7ed6 ${rc(-11.5, -35, 23, 23, 3.5)}`,
    'f #ffffff M-3.4-31.5h6.8v8.5h4.6L0-15.5l-8-7.5h4.6z'),
  // UHC JW Sursee 86 II, «Gruess a d Nochbere»: a piece of the fence between neighbours, with a flower on their side
  GARDEN_FENCE: held('Gartenhag', UP, `o #c98a5a ${rc(-14, -5, 28, 3.6, 1.2)}`, `o #c98a5a ${rc(-14, 4, 28, 3.6, 1.2)}`,
    'o #fff3bf M-12 11V-9l3-4.5 3 4.5v20z', 'o #fff3bf M-3 11V-9l3-4.5 3 4.5v20z', 'o #fff3bf M6 11V-9l3-4.5 3 4.5v20z',
    'l1.6 #2f9e44 M13.5 11q1-8-1-14', `o #ff8fab ${c(12.4, -5.6, 3.2)}`, `f #ffd43b ${c(12.4, -5.6, 1.2)}`),
  // Unihockey Limmattal, «Talfahrt»
  SLEDGE: held('Schlitten', 'translate(0 -12) rotate(-12)', 'l2.2 #a0522d M-8-3v8M7-3v8', `o #c98a5a ${rc(-12, -7, 23, 4.6, 1.6)}`,
    'l2.8 #a0522d M11 6.5h-25q-5-.5-4.5-6', 'l1.5 #e03131 M-12-5l-6.5 5.5'),
} satisfies Record<string, Art>;

export const OPPONENT_FRIENDS = {
  // UHC Pinguin Schötz, «Aufs Glatteis geführt»: it looks at the octopus
  PENGUIN: {
    name: 'Pinguin',
    shapes: shapes(`o #ff922b ${el(112.6, 105.6, 3.2, 1.4)}`, `o #ff922b ${el(119.4, 105.6, 3.2, 1.4)}`, `o #343a40 ${el(116, 95, 8.4, 10.6)}`,
      `f #ffffff ${el(114.4, 97.4, 5.2, 7.4)}`, 'o #343a40 M122 91q5.5 4.5 3.5 11-3.5-3-4.5-6.5z', 'o #ff922b M109 90.4l-5.4 1.8 5.4 1.6z',
      `f #ffffff ${c(112.4, 89, 2)}`, `f ${INK} ${c(112, 89, 1)}`),
  },
  // UH Appenzell II, «Geheimrezept geknackt»: a piece of the cheese itself, with its brown rind and a wink
  APPENZELLER: {
    name: 'Appenzeller',
    shapes: shapes('o #ffe066 M103.5 102.5V97l19.5-9.6q6 1.6 6 7.6v7.5z', 'f #fff3bf M103.5 97l19.5-9.6q3.4.8 5 3.6L108 100.6z | op=0.8',
      'o #b5651d M123.5 87.6q5.5 1.8 5.5 7.4v7.5h-3.6V94q0-2.8-2.700-4.6z', `f #f08c00 ${c(120.4, 97.6, 1.3)}${c(118, 100.6, 0.9)}${c(106.4, 100.8, 0.8)} | op=0.75`,
      `f #ffffff ${c(109.6, 97.2, 2)}${c(115, 94.6, 2)}`, `f ${INK} ${c(109.2, 97.2, 1)}${c(114.6, 94.6, 1)}`,
      `l1.1 ${INK} M110.6 100q2.6 1 4.6-1.4`, 'l1.2 #fff3bf M104.6 97.6l17.6-8.6 | op=0.9'),
  },
  // Unihockey Ruswil, «Mer hend die schönste Chüeh!»: a cow from the Rottal that learnt to swim, with its bell
  COW_FISH: {
    name: 'Kuhfisch',
    shapes: shapes('o #343a40 M125 94.5l7-5.5q-2.2 5.5 0 11z', 'o #f3d9b1 M107.6 88.6l-2.8-5.2 4.8 3.2z', 'o #f3d9b1 M113.4 88.2l.6-5.6 3.2 4.8z',
      `o #ffffff ${rc(104, 87.6, 22.4, 14.6, 6)}`, 'f #343a40 M113.5 88.6h7q1.6 3.6-1.6 5.6-4.4.8-6.2-2.2z',
      'f #343a40 M119.5 98q3.4-2 5.8 0v2.2q-1.4 1.6-4.8 1.6z', `o #ffa8a8 ${el(105, 96.6, 3.6, 3)}`,
      `f ${INK} ${c(103.8, 96, 0.6)}${c(105.8, 97.4, 0.6)}`, `f ${INK} ${c(109.6, 92, 1.5)}`, `f #ffffff ${c(109.2, 91.6, 0.5)}`,
      'l1.3 #adb5bd M116.5 96.4q3 2.2 0 4.2', 'l1.3 #e03131 M107 101.6q4 2.4 8 .2', 'o #fcc419 M109 102.6h4l1 3.8h-6z'),
  },
} satisfies Record<string, Art>;
