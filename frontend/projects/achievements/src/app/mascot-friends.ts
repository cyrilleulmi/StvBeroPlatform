import { Art, c, el, rc, shapes, sparkle } from './mascot-art';

/**
 * The fishy friends of the octopus (ERR-70). A friend swims at the lower corner on the side of the free hand: it is
 * drawn for the right side, around 116/95 and looking at the octopus, and shows mirrored on the left. The big ones
 * also have a part behind the octopus (`back`), on the whole canvas.
 */
const INK = '#3b1a12';

interface Fish {
  x?: number;
  y?: number;
  rx?: number;
  ry?: number;
  body: string;
  fin: string;
  /** Without an eye, for one that wears something over it. */
  eye?: boolean;
}

/** A plain fish that looks to the left: tail, body, back fin, eye and a smile. */
function fish({ x = 116, y = 95, rx = 10, ry = 6, body, fin, eye = true }: Fish): string[] {
  const tail = rx * 0.7;
  const lines = [
    `o ${fin} M${x + rx - 1.5} ${y}l${tail} ${-tail * 0.85}q-2 ${tail * 0.85} 0 ${tail * 1.7}z`,
    `o ${fin} M${x - 3} ${y - ry + 1}q4 ${-ry * 0.9} 9 .2z`,
    `o ${body} ${el(x, y, rx, ry)}`,
    `l1.3 ${fin} M${x + 1} ${y + 1}q3 2.4 0 4`,
    `l1.1 ${INK} M${x - rx + 1.6} ${y + ry * 0.3}q1.8 1.6 3.8 .2`,
  ];
  if (eye) lines.push(`f #ffffff ${c(x - rx * 0.5, y - ry * 0.25, 2.5)}`, `f ${INK} ${c(x - rx * 0.5 - 0.5, y - ry * 0.25, 1.3)}`);
  return lines;
}

function friend(name: string, ...lines: string[]): Art {
  return { name, shapes: shapes(...lines) };
}

/** Lines from a middle outwards: the spikes of a puffer fish. */
function spikes(cx: number, cy: number, from: number, to: number, count: number): string {
  let d = '';
  for (let i = 0; i < count; i++) {
    const angle = (2 * Math.PI * i) / count;
    const at = (r: number) => `${Math.round((cx + r * Math.sin(angle)) * 10) / 10} ${Math.round((cy - r * Math.cos(angle)) * 10) / 10}`;
    d += `M${at(from)}L${at(to)}`;
  }
  return d;
}

export const FRIENDS = {
  // --- The levels of the series: the higher, the more of a show ----------------------------------------------------
  GOLDFISH: friend('Goldfisch', ...fish({ body: '#ffa94d', fin: '#ff922b' }), `l1.1 #e6a700 ${c(111, 93.5, 3.6)}`,
    'l0.9 #e6a700 M113 96.6q2 4 1 8 | dash=1 2.4', `l1 #74c0fc ${c(103, 86, 1.7)}`, `l1 #74c0fc ${c(100.5, 81, 1.1)}`),
  SEAHORSE: friend('Seepferdchen', `l7 ${INK} M115 87q7 6 2 13t-5 6q-3-1-1-4`, 'l4.6 #74c0fc M115 87q7 6 2 13t-5 6q-3-1-1-4',
    'o #74c0fc M110 85l-7.6 1.2v2.6l7.6.6z', `o #74c0fc ${c(114, 85, 5.4)}`, 'o #4dabf7 M112 80l1.4-4 2 3.4 2.4-3 .6 4.4z',
    'o #a5d8ff M121 92q5 0 5 4t-5 3z', `f #ffffff ${c(112.4, 84, 1.9)}`, `f ${INK} ${c(112, 84, 1)}`, 'l1 #1c7ed6 M117 93h3M117.6 97h3M116 101h3 | op=0.7'),
  ANGELFISH: friend('Engelsfisch', 'o #ffe066 M117 84q7-13 12-9-5 5-5 12z', 'o #ffe066 M117 104q7 13 12 9-5-5-5-12z',
    'o #ffe066 M125 94l7-6q-2 6 0 12z', 'o #fff3bf M104 94l12-13 10 13-10 13z', 'l1.8 #f08c00 M113.6 85.6v16.8M119.4 87v14',
    `f #ffffff ${c(109.4, 92.6, 2.2)}`, `f ${INK} ${c(109, 92.6, 1.1)}`, `l1 ${INK} M105.6 96q1.6 1.4 3.2.2`,
    `l1.7 #ffd43b ${el(112, 77, 5.4, 1.8)} | fx=glow`),
  JELLYFISH: friend('Leuchtqualle',
    'l1.7 #cc5de8 M109 95q-2.4 5 .6 8t-1 7M116 96q2.4 5-.6 8t1 7M123 95q2.4 5-.6 8t.6 6 | fx=sway | at=116px 94px',
    'l1.2 #f3d9fa M112.5 96q-1.6 5 .6 8M119.5 96q1.6 5-.6 8 | fx=sway | at=116px 94px',
    'o #e599f7 M104.5 93a11.5 11 0 0 1 23 0q-2.9 3.4-5.75 0-2.9 3.4-5.75 0-2.9 3.4-5.75 0-2.9 3.4-5.75 0z | fx=glow',
    'f #ffffff M108 88q2-5 7-6-4 2.4-5 6z | op=0.7', `f ${INK} ${c(112.4, 89, 1.2)}`, `f ${INK} ${c(119.6, 89, 1.2)}`,
    `l1 ${INK} M114.4 91.4q1.6 1.4 3.2 0`, `f #fff3bf ${sparkle(128, 80, 2.6)} | fx=glow`, `f #fff3bf ${sparkle(103, 82, 2)} | fx=glow`),
  SWORDFISH: friend('Schwertfisch', 'o #364fc7 M126 94l7-8q-2.4 8 0 16z', 'o #364fc7 M114 89q3-10 10-8-3 4-2 8z',
    `o #5c7cfa ${el(117, 94, 10.5, 5.4)}`, `f #dbe4ff ${el(116, 97, 7.5, 2)}`, 'o #dee2e6 M108 92.6L90 94.4l18 2.4z',
    'l1 #ffffff M92 94.2l14-.9 | op=0.9', `f #ffffff ${c(110.6, 92.6, 2.2)}`, `f ${INK} ${c(110.2, 92.6, 1.1)}`,
    'l1.3 #364fc7 M118 95q3 2.4 0 4', `f #ffffff ${sparkle(91, 91, 2.4)} | fx=glow`),
  UFO_SQUID: friend('Alien im UFO', 'f #c5f6fa M109.5 96l-4.5 15h22l-4.5-15z | op=0.4 | fx=glow',
    `f #8ce99a ${el(116, 86.6, 4.2, 3.8)}`, 'l1.2 #8ce99a M114 83.6l-1.6-3.4M118 83.6l1.6-3.4', `f #8ce99a ${c(112.2, 79.8, 1.1)}${c(119.8, 79.8, 1.1)}`,
    `f ${INK} ${el(114.4, 86.4, 1, 1.5)}${el(117.6, 86.4, 1, 1.5)}`, 'b1.6 #c5f6fa66 #1098ad M107.5 91a8.5 9 0 0 1 17 0z',
    `o #adb5bd ${el(116, 92.6, 14.5, 4.4)}`, 'l1 #868e96 M103 93.4q13 3.4 26 0',
    `f #ffd43b ${c(106.6, 92.4, 1.3)} | fx=glow`, `f #ff6b6b ${c(116, 94.2, 1.3)} | fx=glow`, `f #69db7c ${c(125.4, 92.4, 1.3)} | fx=glow`),
  SPACE_WHALE: {
    name: 'Kosmischer Wal',
    // It carries the octopus through space: its head on the side of the stick, its fluke on the side of the friend
    back: shapes(
      'o #5c7cfa M110 88c8-8 10-18 6-28 6 2 10 6 11 13 2-6 5-9 8-8-1 12-8 22-17 27z',
      'o #5c7cfa M-11 97C-11 80 18 72 60 73s62 6 67 17c4 9-20 24-67 24s-71-4-71-17z',
      'f #bac8ff M-6 103c22 9 92 10 116-3-8 12-38 13-58 13s-52-1-58-10z | op=0.6',
      `f #ffffff ${c(-3, 89, 2.6)}`, `f #1b1040 ${c(-3.5, 89, 1.4)}`, 'l1.3 #1b1040 M-9 97q5 4 12 1',
      `f #fff3bf ${sparkle(24, 82, 2.6)} | fx=glow`, `f #ffffff ${c(100, 82, 1.2)}`, `f #fff3bf ${sparkle(112, 100, 2.4)} | fx=glow`,
      `f #ffffff ${c(10, 104, 1.1)}`, `f #ffffff ${c(88, 106, 1)}`,
      `f #fff3bf ${sparkle(16, 62, 3.2)} | fx=glow`, `f #ffffff ${c(12, 54, 1.3)}`, `f #fff3bf ${sparkle(21, 48, 2.2)} | fx=glow`,
    ),
    shapes: [],
  },

  // --- For rare achievements -----------------------------------------------------------------------------------------
  HERMIT_CRAB: friend('Einsiedlerkrebs', 'l1.5 #c92a2a M107 101l-2.6 4.4M111.4 102l-.6 4.6', `o #ff6b6b ${c(102.6, 100, 2.6)}`,
    `o #ff6b6b ${el(108.6, 98.4, 5.2, 3.6)}`, `o #e9b872 ${c(118.6, 93, 8.6)}`,
    'l1.5 #a0522d M118.6 93a2.6 2.6 0 1 1 2.6 2.6 5.2 5.2 0 1 1-5.2-5.2 7.4 7.4 0 0 1 7.4-6.4',
    `l1.2 ${INK} M106.4 95.4v-4M110 95v-4`, `f #ffffff ${c(106.4, 90.4, 1.9)}${c(110, 90, 1.9)}`, `f ${INK} ${c(106, 90.4, 0.9)}${c(109.6, 90, 0.9)}`),
  ARCHERFISH: friend('Schützenfisch', ...fish({ y: 96, body: '#dee2e6', fin: '#adb5bd' }), 'l1.8 #343a40 M113.6 91.4v5.6M118.6 91v7M123 92.4v5',
    `f #4dabf7 ${c(103, 91, 1.7)}`, `f #4dabf7 ${c(99.4, 85.6, 1.4)} | fx=glow`, `f #4dabf7 ${c(96.6, 79.6, 1.1)}`),
  PILOT_FISH: friend('Pilotfisch', ...fish({ ry: 5.6, body: '#e7f5ff', fin: '#1c7ed6' }), 'l2.4 #1864ab M114.4 90.4v9.2M119 90v10M123 91.6v6.8',
    'l1.6 #a0522d M106.4 91.4q5.6-4 10.6-.6', `b1.2 #a5d8ff99 ${INK} ${c(110.6, 93.4, 2.7)}`),
  PUFFERFISH: friend('Kugelfisch', `l1.5 #f08c00 ${spikes(116, 94, 9.4, 13.4, 14)}`, 'o #f08c00 M125.6 94l5.4-3.6v7.2z', `o #ffe066 ${c(116, 94, 10)}`,
    `f #fff9db ${el(116, 98.6, 7, 3.6)}`, `f #ffffff ${c(111, 91.4, 2.8)}${c(119.4, 91.4, 2.8)}`, `f ${INK} ${c(110.6, 91.4, 1.4)}${c(119, 91.4, 1.4)}`,
    `l1.3 ${INK} ${c(114.6, 96.6, 1.5)}`),
  BLIND_FISH: friend('Blindfisch', ...fish({ body: '#ffe3e3', fin: '#ffa8a8', eye: false }), `f #212529 ${rc(106.6, 91.2, 7.6, 4.4, 1.6)}`,
    'l1.1 #212529 M114 92.6l11-1.6', 'l1 #ffffff M108 92.4h3 | op=0.7', 'l1.4 #f8f9fa M103 99l-7 9', 'l1.4 #e03131 M97.6 106l-1.6 2'),
  ANGLERFISH: friend('Laternenfisch', 'o #495057 M126.4 96l6-4.6v9.2z', `o #343a40 ${el(118, 96, 10, 8)}`,
    'f #ffffff M108.4 97.6l1.8 3.2 1.8-3.2 1.8 3.2 1.8-3.2 1.8 3.2 1.8-3.2z', `f #ffe066 ${c(113.4, 92, 2.4)} | fx=glow`, `f ${INK} ${c(113, 92, 1)}`,
    'l1.5 #343a40 M118 88.4q-3-11-12-6.4', `f #ffe066 ${c(105, 82, 3.2)} | fx=glow`, `f #fff9db ${c(105, 82, 1.4)}`),
  CATSHARK: friend('Katzenhai', 'o #343a40 M117 90l4.4-6.6 2 7.6z', ...fish({ rx: 11, ry: 5.6, body: '#495057', fin: '#343a40', eye: false }),
    'o #495057 M106.6 91.4l.4-5.6 4.4 3.4z', 'o #495057 M112.4 89.6l2.4-5.4 3 4.8z', `f #c0eb75 ${c(110, 94, 2.2)}`, `l0.9 ${INK} M110 92.4v3.2`,
    'l0.8 #f1f3f5 M105.6 96.4l-5.4-1M105.6 97.8l-5.4 1.2'),
  PIZZA_RAY: friend('Pizza-Rochen', 'l1.3 #c98a5a M128 96q4.4 2 3 8.6', 'o #ffd43b M103 96l23-10.6v21.2z', 'l3.8 #c98a5a M126 86.4v19.2',
    `f #e03131 ${c(116, 93.6, 2.1)}${c(121.4, 99.6, 1.7)}${c(120.6, 90, 1.5)}`, `f #2f9e44 ${c(114, 99.4, 1)}${c(118.6, 96.6, 0.9)}`,
    `f ${INK} ${c(108.6, 94.6, 1)}${c(108.6, 97.6, 1)}`, `l0.9 ${INK} M105.4 95.2q1 1 0 1.8`),
  // The one bird among the fish: it comes back from the ashes, like who was injured (E-234)
  PHOENIX: friend('Phönix',
    'o #ff6b00 M121 98q9 0 13 9-5-1-7 1 2 3 1 6-6-2-9-9z | fx=glow', 'f #ffd43b M123 100.4q5 1 7 5-3 0-4 1.6-2-2-3.6-6z',
    `l1.3 #a0522d M112.4 101.6v4.2M117.2 101.6v4.2`, `o #ff922b ${el(115, 96, 8, 6.4)}`, `f #ffd43b ${el(113.4, 98.4, 4.8, 2.9)}`,
    'o #ff6b00 M116 93q2-12 12-16-1 5 1 7 3-2 5-1-3 2-3 6 2 0 3 1-6 6-18 3z | fx=nod | at=116px 93px',
    'f #ffd43b M119 91.6q2-7 7-10-.6 4 .8 5.6 2-1 3.4-.6-2.4 2-2.6 4.4-4 2-8.6.6z | fx=nod | at=116px 93px',
    'o #ffd43b M104.6 84q-2-6 2-9.4 0 3 2 4 0-4 4-6-1 6 .4 11.4z | fx=glow', `o #ff922b ${c(107.4, 88.4, 5.2)}`,
    'o #ffd43b M102.8 88l-5.2 1.8 5.2 1.8z', `f #ffffff ${c(105.8, 87.6, 1.9)}`, `f ${INK} ${c(105.4, 87.6, 1)}`,
    `f #ffd43b ${sparkle(98, 78, 2.4)} | fx=glow`, `f #ff922b ${c(126, 72, 1.1)} | fx=rise`, `f #ffd43b ${c(133, 96, 1)} | fx=rise | wait=-0.8`),

  // --- From the shop ---------------------------------------------------------------------------------------------
  GUPPY: friend('Guppy', 'o #ff8fab M120 97q9-10 11-2-3.4 2 0 4-2 8-11-2z', ...fish({ y: 97, rx: 7, ry: 4.6, body: '#74c0fc', fin: '#ff8fab' })),
  CLOWNFISH: friend('Clownfisch', ...fish({ ry: 6.5, body: '#ff922b', fin: '#e8590c' }), 'l2.8 #ffffff M113.6 90v10M120.4 90.4v9.2',
    'l0.7 #3b1a12 M112.2 90.2v9.6M115 89.8v10.4M119 90.2v9.6M121.8 90.8v8.4 | op=0.6'),
  CRAB: friend('Krebsli', 'l1.7 #c92a2a M109 102l-3 4.4M113 104l-1 4.4M119 104l1 4.4M123 102l3 4.4', 'l2.2 #c92a2a M108.6 95l-3.4-3.6M123.4 95l3.4-3.6',
    'o #ff6b6b M100.4 89a4 4 0 1 1 6.4 3.2l-2.6-3.6z', 'o #ff6b6b M131.6 89a4 4 0 1 0-6.4 3.2l2.6-3.6z', `o #ff6b6b ${el(116, 98, 9.4, 6.2)}`,
    `l1.2 ${INK} M112.6 93v-3.4M119.4 93v-3.4`, `f #ffffff ${c(112.6, 88.6, 2)}${c(119.4, 88.6, 2)}`, `f ${INK} ${c(112.4, 88.6, 1)}${c(119.2, 88.6, 1)}`,
    `l1.1 ${INK} M113.4 99.4q2.6 2 5.2 0`),
  TURTLE: friend('Schildkröte', `o #8ce99a ${el(110, 101, 3.8, 2)}`, `o #8ce99a ${el(123, 101, 3.8, 2)}`, 'o #8ce99a M127 98l4 1.4-4 1.2z',
    `o #8ce99a ${c(103.6, 96, 3.9)}`, 'o #2f9e44 M105.6 99a10.6 9 0 0 1 21.2 0z', 'l1.1 #8ce99a M110.6 93.6l3.2 5.4M116.2 90.4v8.6M121.8 93.6l-3.2 5.4',
    `f ${INK} ${c(102.4, 95.4, 1)}`, `l0.9 ${INK} M101 97.6q1.4 1.2 2.8.2`),
  SHARK: friend('Hai', 'o #495057 M115 87.6l5.6-9.6 3 10.6z', ...fish({ x: 115, y: 94, rx: 13, ry: 7, body: '#868e96', fin: '#495057', eye: false }),
    `f #f1f3f5 ${el(113.6, 98.4, 9, 2.4)}`, 'f #ffffff M103 95.6l1.6 2.6 1.6-2.6 1.6 2.6 1.6-2.6z', `f #212529 ${rc(104.6, 89.6, 7.6, 3.8, 1.3)}`,
    'l1 #212529 M112 90.6l8-1', 'l1 #ffffff M106 90.8h2.6 | op=0.7'),
  KOI: friend('Glücks-Koi', 'o #ff922b M125 95q9-11 9 0t-9 0z', ...fish({ rx: 11, body: '#ffffff', fin: '#ff922b' }),
    `f #e03131 ${el(118.4, 92.4, 4.2, 2.3)}`, `f #ff922b ${el(112.6, 97.4, 2.6, 1.6)}`, `f #e03131 ${c(122.6, 97, 1.5)}`,
    'l0.9 #ff922b M105.6 96.6q-3 1.4-3.6 4', `f #ffd43b ${sparkle(101.6, 86.6, 2.8)} | fx=glow`, `f #ffd43b ${sparkle(128, 84.6, 2.2)} | fx=glow`,
    `f #ffd43b ${sparkle(110, 105.4, 1.9)} | fx=glow`),
  NARWHAL: friend('Narwal', 'o #74c0fc M126.6 95q6.4-6.4 6.4-1t-6.4 5z', 'o #a5d8ff M103.6 96a12.4 9.4 0 0 1 24.8 0q0 6.4-12.4 6.4t-12.4-6.4z',
    `f #e7f5ff ${el(115, 99.6, 8, 2.4)}`, 'o #ffd43b M105.6 90.6L95.4 76l13 10.6z', 'l1.2 #ff8fab M102.4 85.4l2.6-2M99.6 81.4l2-1.6',
    'l1.2 #69db7c M104 87.6l2.4-1.8', `f ${INK} ${c(109.6, 94.6, 1.4)}`, `f #ffffff ${c(110, 94.2, 0.5)}`, `f #ff8fab ${el(111.6, 97.6, 2, 1.1)} | op=0.7`,
    `l1 ${INK} M105.6 97.6q1.6 1.6 3.4.4`, `f #ffffff ${sparkle(94.6, 71.6, 3)} | fx=glow`, `f #fff3bf ${sparkle(125, 84.6, 2.2)} | fx=glow`),
} satisfies Record<string, Art>;
