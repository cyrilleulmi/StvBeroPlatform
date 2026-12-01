import { Art, Background, c, el, heart, rc, Shape, shape, shapes, Skin, sparkle, star } from './mascot-art';

/** The colours and designs of the octopus, and what stands behind it (ERR-61). */

/** A light band over the forehead and a shade under the chin: what makes a skin look like metal. */
const HIGH = 'M27 46C30 26 44 14 60 14s30 12 33 32C80 34 40 34 27 46z';
const LOW = 'M25 66c8 13 22 16 35 16s27-3 35-16c-10 9-22 11-35 11s-25-2-35-11z';

/** A cross with arms of the same length. */
function cross(cx: number, cy: number, length: number, width: number): string {
  return rc(cx - width / 2, cy - length / 2, width, length, 0.4) + rc(cx - length / 2, cy - width / 2, length, width, 0.4);
}

function colour(name: string, skin: string, edge: string, shine: string, spot: string, more: Partial<Skin> = {}): Art {
  return { name, skin: { skin, edge, shine, spot, ...more } };
}

export const SKINS = {
  CORAL: colour('Koralle', '#ff7a59', '#a8391f', '#ffb39e', '#ff9a80'),
  MINT: colour('Minze', '#63d9b0', '#1f8a66', '#b5f2dc', '#8ee6c6'),
  SKY: colour('Himmelblau', '#5fb6ff', '#1c6fbf', '#b8ddff', '#8accff'),
  LILAC: colour('Flieder', '#b79cff', '#6a48c9', '#ddd0ff', '#cbb8ff'),
  LEMON: colour('Zitrone', '#ffd84d', '#b98a00', '#fff0a8', '#ffe680'),
  BUBBLEGUM: colour('Kaugummi', '#ff8ec7', '#c2408a', '#ffc4e2', '#ffabd5'),
  SLATE: colour('Schiefer', '#8d99a8', '#4a5563', '#c3cbd6', '#a6b0bd'),
  CAMO: colour('Tarnfarbe', '#7a9a5b', '#3d5229', '#a9c48a', '#7a9a5b', {
    pattern: shapes(
      'f #55703c M28 44q6-8 14-4 4 6-2 10-8 4-12-6zM70 18q10-4 16 4 0 8-8 8-10-2-8-12zM48 74q8-6 16-2 2 6-6 8-8 0-10-6z',
      'f #a9c48a M54 24q6-4 10 2-2 6-8 4-4-2-2-6zM80 52q8-2 12 4-2 8-10 6-4-4-2-10zM30 64q6-2 8 4-2 6-8 4-2-4 0-8z | op=0.8',
      'f #3d5229 M40 26q4-2 6 2-2 4-6 2zM84 70q4-2 6 2-2 4-6 2z',
    ),
  }),
  WATERMELON: colour('Wassermelone', '#ff6b81', '#2f9e44', '#ffb3c0', '#ff6b81', {
    pattern: shapes(
      `f #3b1a12 ${el(40, 36, 1.6, 2.6)}${el(56, 26, 1.6, 2.6)}${el(74, 30, 1.6, 2.6)}${el(86, 46, 1.6, 2.6)}${el(30, 52, 1.6, 2.6)}${el(46, 78, 1.6, 2.6)}${el(76, 78, 1.6, 2.6)}`,
      `l2.6 #d8f5a2 ${LOW.replace(/z$/, '')} | op=0.9`,
    ),
  }),
  DOTTY: colour('Konfetti-Tupfen', '#fff3e0', '#c98a5a', '#ffffff', '#fff3e0', {
    pattern: shapes(
      `f #ff6b6b ${c(38, 36, 4)}`, `f #4dabf7 ${c(60, 23, 4.5)}`, `f #69db7c ${c(81, 37, 4)}`, `f #b197fc ${c(29, 51, 3)}`,
      `f #ff922b ${c(91, 52, 3)}`, `f #ffd43b ${c(74, 21, 3)}`, `f #ff8fab ${c(60, 42, 3)}`, `f #4dabf7 ${c(46, 78, 3)}`,
      `f #ff6b6b ${c(76, 78, 3)}`,
    ),
  }),
  NEON: colour('Neon', '#16161d', '#39ff88', '#3a3a48', '#16161d', {
    ink: '#39ff88',
    eye: '#39ff88',
    pattern: shapes('l1.8 #ff3df0 M31 38q29-20 58 0 | fx=glow', 'l1.8 #3dd5ff M27 68q33 15 66 0 | fx=glow',
      `f #ff3df0 ${sparkle(84, 26, 3.4)} | fx=glow`, `f #3dd5ff ${sparkle(34, 28, 2.6)} | fx=glow`),
  }),
  LAVA: colour('Lava', '#2b1a17', '#120907', '#5a3a30', '#2b1a17', {
    ink: '#ffb347',
    eye: '#ffd43b',
    pattern: shapes(
      'l3.4 #ff6b00 M30 38l8 8-4 9 9 7M88 34l-9 9 5 8-8 9M52 16l5 9-4 7M70 78l-6-6 4-6M36 74l6-4 | op=0.9 | fx=glow',
      'l1.2 #ffd43b M30 38l8 8-4 9 9 7M88 34l-9 9 5 8-8 9M52 16l5 9-4 7M70 78l-6-6 4-6M36 74l6-4',
      `f #ff922b ${c(74, 24, 2.4)} | fx=glow`, `f #ff922b ${c(28, 58, 1.8)} | fx=glow`,
    ),
  }),
  SUNBURN: colour('Krebsrot', '#ff5a4d', '#a31d15', '#ffb0a8', '#ff7b70', {
    // The sunglasses left their mark
    pattern: shapes('f #ffc2b8 M30 50q30-8 60 0v12q-30-8-60 0z | op=0.9', `f #ffd9d4 ${el(60, 64, 4, 2.2)}`),
  }),
  WHITE_VEST: colour('Weisse Weste', '#ffffff', '#9aa3ad', '#ffffff', '#edf1f5', {
    pattern: shapes(`f #74c0fc ${sparkle(84, 27, 4.5)} | fx=glow`, `f #74c0fc ${sparkle(33, 40, 3)} | fx=glow`),
  }),
  TIGER: colour('Tigerli', '#ff9f2e', '#a85a00', '#ffc97a', '#ff9f2e', {
    pattern: shapes(
      'f #5a2d0c M25 48l10 3-9.5 3zM24 60l9 2-8 3zM95 48l-10 3 9.5 3zM96 60l-9 2 8 3z',
      'f #5a2d0c M51 15l3.5 10 3-10.8zM62 14.3l3 10.7 3.5-9.6zM43 19.5l1.5 7 4-9.2zM73 17.5l3.6 9 1.6-6.6z',
    ),
  }),
  MIDNIGHT: colour('Mitternacht', '#2f3f73', '#141c3d', '#5d72b3', '#3b4e8c', {
    ink: '#e8ecff',
    eye: '#ffe9a8',
    pattern: shapes('f #ffe9a8 M78 19a8 8 0 1 0 8 10 6.5 6.5 0 0 1-8-10z', `f #ffffff ${c(88, 42, 1.3)}`, `f #ffffff ${c(34, 44, 1.1)}`),
  }),
  RAINBOW_SKIN: colour('Regenbogen', '#ff6b6b', '#c92a2a', '#ffffff', '#ff6b6b', {
    fx: 'rainbow',
    // A rainbow over the forehead; the rest of it wanders through the colours
    pattern: shapes('l4.5 #ffd43b M33 33q27-22 54 0', 'l4.5 #69db7c M30 38q30-22 60 0', 'l4.5 #4dabf7 M27.5 43.5q32.5-21 65 0'),
  }),
  BLACK_CAT: colour('Schwarze Katze', '#2b2b31', '#0c0c0f', '#55555e', '#2b2b31', {
    ink: '#f1f3f5',
    eye: '#c0eb75',
    pattern: shapes('l1.2 #f1f3f5 M27 65l10 1.5M27 71l10-1M93 65l-10 1.5M93 71l-10-1 | op=0.8'),
  }),
  GHOST: colour('Gespenst', '#f4f7fb', '#aab4c2', '#ffffff', '#e3e9f1', { opacity: 0.78, fx: 'float' }),
  FROZEN: colour('Tiefgekühlt', '#a8e4ff', '#3a9cc9', '#e6f8ff', '#d0f0ff', {
    pattern: shapes(
      'f #ffffff M32 30C37 19 48 14 60 14s23 5 28 16q-5-3-9 1-5-5-9.5 0-5-5-9.5 0-5-5-9.5 0-5-4-9-1z | op=0.85',
      `f #ffffff ${sparkle(82, 44, 3.5)}`, `f #ffffff ${sparkle(31, 56, 3)}`, `f #ffffff ${sparkle(77, 76, 3)}`,
    ),
  }),

  // --- The long steps of the series -----------------------------------------------------------------------------
  GOLD: colour('Vergoldet', '#f5c030', '#8a5a00', '#fff7cf', '#ffe27a', {
    pattern: shapes(`f #fff7cf ${HIGH} | op=0.7 | fx=glow`, `f #b17a00 ${LOW} | op=0.4`, `f #ffffff ${sparkle(83, 27, 4.5)} | fx=glow`),
  }),
  SWISS: colour('Schweizerkreuz', '#e03131', '#8f1414', '#ff8787', '#e03131', {
    // One cross on the forehead, and two where no hat hides them
    pattern: shapes(`f #ffffff ${cross(60, 30, 14, 4.4)}`, `f #ffffff ${cross(41, 77.4, 6.6, 2.1)}${cross(79, 77.4, 6.6, 2.1)}`),
  }),
  DIPLOMAT: colour('Weltkugel', '#3b9be0', '#1b5e9b', '#b8ddff', '#3b9be0', {
    pattern: shapes(
      'f #51cf66 M33 31q8-8 16-4 4 6-2 10-4 6-10 4-6-4-4-10z', 'f #51cf66 M70 21q10 0 14 8-2 6-8 4-8-2-6-12z',
      'f #51cf66 M62 75q8-6 16-2-2 7-10 7-6 0-6-5z', 'f #51cf66 M26 60q4-2 6 2 0 6-4 8-3-4-2-10z',
    ),
  }),
  PEARL: colour('Perlmutt', '#f3efff', '#a79fd0', '#ffffff', '#e6dcff', {
    fx: 'aura',
    pattern: shapes(
      `f #ffffff ${HIGH} | op=0.85`, `f #c9b8ff ${LOW} | op=0.4`, 'l3 #ffc9de M30 45q30-22 60 0 | op=0.45',
      'l3 #a5d8ff M27 54q33-24 66 0 | op=0.4', 'l3 #b2f2bb M26 64q34-24 68 0 | op=0.35',
      `f #ffffff ${sparkle(84, 30, 4)} | fx=glow`, `f #ffffff ${sparkle(30, 62, 2.6)} | fx=glow`, `f #ffffff ${sparkle(88, 70, 2.2)}`,
    ),
  }),
  MYSTIC: colour('Zaubernebel', '#7b2cbf', '#240046', '#e0aaff', '#9d4edd', {
    ink: '#f3e8ff',
    eye: '#ffe9a8',
    pattern: shapes(
      `f #e0aaff ${HIGH} | op=0.3`, `f #3c096c ${LOW} | op=0.55`, 'l2.4 #e0aaff M30 40q8-10 18-6t16-4 18-2 | op=0.45',
      'l2 #c77dff M28 66q10 8 20 4t22 4 20-6 | op=0.5', 'f #ffe9a8 M88 60a6 6 0 1 0 5 9.4 5 5 0 0 1-5-9.4z | fx=glow',
      `l1.1 #ffe9a8 ${c(60, 27, 7.4)} | op=0.8`, `l1.1 #ffe9a8 ${star(60, 27, 7, 5, 0.38)} | fx=glow`,
      `f #ffe9a8 ${sparkle(33, 44, 3.5)} | fx=glow`, `f #ffe9a8 ${sparkle(80, 76, 2.5)}`, `f #ffe9a8 ${sparkle(30, 64, 2.5)}`,
    ),
  }),
  MARBLE: colour('Marmor', '#eceff1', '#90a4ae', '#ffffff', '#eceff1', {
    // Cracks mended with gold
    pattern: shapes(
      'l1.3 #90a4ae M30 40q10 4 14 14t12 14M70 16q-2 10 6 16t10 14M40 80q8-6 18-4M86 60q-6 4-6 12 | op=0.7',
      'l1.7 #e6a700 M26 54q10 0 14 8M94 46q-10 4-11 13M52 14q5 8-1 15M66 82q-2-6 4-9 | fx=glow',
      `f #ffffff ${sparkle(82, 26, 3)} | fx=glow`,
    ),
  }),
  STEEL: colour('Ritterstahl', '#adb5bd', '#495057', '#ffffff', '#ced4da', {
    pattern: shapes(
      `f #ffffff ${HIGH} | op=0.55 | fx=glow`, `f #495057 ${LOW} | op=0.35`, 'l1.4 #6c757d M24.5 64q35.5 12 71 0M60 13.5v15 | op=0.8',
      'l1.2 #6c757d M36 26q-8 8-10 20M84 26q8 8 10 20 | op=0.6',
      `f #6c757d ${c(29, 56, 1.8)}${c(91, 56, 1.8)}${c(60, 17, 1.8)}${c(40, 74, 1.5)}${c(80, 74, 1.5)}${c(60, 79, 1.5)}`,
      `f #ffffff ${sparkle(82, 28, 3.6)} | fx=glow`,
    ),
  }),
  HOLOGRAM: colour('Hologramm', '#5ee7f2', '#1098ad', '#c5f6fa', '#5ee7f2', {
    opacity: 0.72,
    fx: 'flicker',
    pattern: shapes(
      'l1.5 #ffffff M36 24H84M28 34H92M24.5 44H95.5M23 54H97M23.5 64H96.5M30 74H90 | op=0.45',
      'l1 #c5f6fa M44 18V82M60 13V84M76 18V82 | op=0.3',
      `f #ffffff ${rc(24, 47, 11, 2.4)} | op=0.6 | fx=glow`, `f #ff6bd6 ${rc(83, 37, 10, 2)} | op=0.6`,
      `f #fff3bf ${rc(66, 71, 13, 2)} | op=0.5 | fx=glow`, `f #ff6bd6 ${rc(30, 68, 7, 1.6)} | op=0.5 | fx=glow`,
    ),
  }),
  COSMOS: colour('Sternenhimmel', '#5f3dc4', '#1b1040', '#b197fc', '#5f3dc4', {
    ink: '#efe9ff',
    eye: '#fff3bf',
    pattern: shapes(
      `f #150a3d ${LOW} | op=0.55`, `f #e599f7 ${el(38, 66, 10, 5.5)} | op=0.28`, `f #74c0fc ${el(82, 68, 9, 5)} | op=0.28`,
      `f #ffa94d ${c(81, 29, 5.2)}`, `l1.5 #ffe8cc ${el(81, 29, 9, 2.5)} | t=rotate(-20 81 29)`,
      'l1.6 #ffffff M27 27l13 6 | op=0.8', `f #fff3bf ${sparkle(41.5, 33.6, 3.6)} | fx=glow`,
      `f #ffffff ${c(53, 20, 1.3)}`, `f #fff3bf ${sparkle(88, 50, 3)} | fx=glow`, `f #ffffff ${c(30, 52, 1.3)}`,
      `f #ffffff ${c(72, 77, 1.4)}`, `f #fff3bf ${sparkle(40, 76, 2.6)} | fx=glow`, `f #ffffff ${c(66, 17, 1)}`, `f #ffffff ${c(92, 62, 1.1)}`,
    ),
  }),
  // --- A title, worn only while it is held (ERR-66) ---------------------------------------------------------------
  MVP_STAR: colour('MVP-Stern', '#ffd43b', '#24242b', '#fff3bf', '#ffe066', {
    // Friendly: yellow with its usual dark eyes, black from the outline to the cape. The black collar under the chin
    // with its clasp and the stars at the sides sit below the forehead: it shows under every hat.
    fx: 'aura',
    pattern: shapes(`f #24242b ${LOW} | op=0.92`, `f #24242b ${star(30.5, 54, 5.2)}`, `f #24242b ${star(89.5, 54, 5.2)}`, `f #ffd43b ${star(60, 79.6, 3)}`),
    // A black cape behind it, down to the floor, with a yellow hem
    back: shapes(
      'b2.4 #2f2f38 #17171c M28 54C8 60-8 86-5 111q10-6 20 0 10-6 20 0 12.5-6 25 0 12.5-6 25 0 10-6 20 0 10-6 20 0C128 86 112 60 92 54z',
      'l1.8 #ffd43b M-2 106.5q8.5-4.5 17 0 10-6 20 0 12.5-6 25 0 12.5-6 25 0 10-6 20 0 8.5-4.5 17 0 | op=0.9',
      'l1.2 #17171c M15 105C14 90 20 76 28 66M105 105c1-15-5-29-13-39M60 105V86 | op=0.7',
    ),
  }),
} satisfies Record<string, Art>;

function behind(name: string, fill: string, ...lines: (string | Shape[])[]): Art {
  const list = lines.flatMap((line) => (typeof line === 'string' ? [shape(line)] : line));
  return { name, background: { fill, shapes: list } satisfies Background };
}

/** People on a stand: rows of heads in the colours of a crowd. */
function crowd(): Shape[] {
  const colours = ['#ffd43b', '#ff8fab', '#69db7c', '#ffffff', '#ff922b', '#74c0fc'];
  const heads: Shape[] = [];
  for (let row = 0; row < 6; row++) {
    for (let i = 0; i < 9; i++) {
      const x = -8 + i * 17 + (row % 2) * 8;
      heads.push(shape(`f ${colours[(row * 2 + i) % colours.length]} ${c(x, -10 + row * 24, 7)}`));
      heads.push(shape(`f ${colours[(row * 2 + i) % colours.length]} ${el(x, 2 + row * 24, 8, 6)} | op=0.6`));
    }
  }
  return heads;
}

/** The joints of a brick wall. */
function joints(): Shape[] {
  let d = '';
  for (let row = 0; row < 9; row++) {
    const y = -24 + row * 16;
    d += `M-12 ${y}h150`;
    for (let x = -12 + (row % 2) * 14; x < 136; x += 28) d += `M${x} ${y}v16`;
  }
  return [shape(`l2 #f1d9c9 ${d} | op=0.75`)];
}

/** Lines from a middle outwards: the ticks of a clock, the rays of a burst. */
function spokes(cx: number, cy: number, from: number, to: number, count: number): string {
  let d = '';
  for (let i = 0; i < count; i++) {
    const angle = (2 * Math.PI * i) / count;
    const at = (r: number) => `${Math.round((cx + r * Math.sin(angle)) * 10) / 10} ${Math.round((cy - r * Math.cos(angle)) * 10) / 10}`;
    d += `M${at(from)}L${at(to)}`;
  }
  return d;
}

function burst(cx: number, cy: number, r: number, colour: string): Shape[] {
  return [shape(`l2.2 ${colour} ${spokes(cx, cy, r * 0.35, r, 10)} | fx=glow`), shape(`f ${colour} ${c(cx, cy, 1.8)}`)];
}

/** Wedges of light around the middle. */
function rays(): Shape[] {
  let d = '';
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * i) / 4;
    const at = (angle: number) => `${Math.round(60 + 110 * Math.sin(angle))} ${Math.round(48 - 110 * Math.cos(angle))}`;
    d += `M60 48L${at(a - 0.2)}L${at(a + 0.2)}z`;
  }
  return [shape(`f #ffe066 ${d}`)];
}

export const BACKGROUNDS = {
  SUNSET: behind('Abendrot', 'linear-gradient(#ffd166, #ff8c61 55%, #c9507a)',
    `f #fff3b0 ${c(60, 102, 32)} | op=0.85`, 'l3 #ffffff M-4 18h30M94 4h28 | op=0.5'),
  OCEAN: behind('Meer', 'linear-gradient(#bfe9ff, #4dabf7 45%, #1864ab)',
    'l3 #ffffff M-10 70q12-8 24 0t24 0 24 0 24 0 24 0 24 0 | op=0.5',
    'l3 #ffffff M-16 92q12-8 24 0t24 0 24 0 24 0 24 0 24 0 | op=0.35',
    `f #ffffff ${c(16, 30, 3)} | op=0.5`, `f #ffffff ${c(106, 14, 4)} | op=0.5`, `f #ffffff ${c(114, 50, 2.5)} | op=0.5`),
  MEADOW: behind('Blumenwiese', 'linear-gradient(#bfe9ff, #e8f9ff 60%)',
    `f #ffd43b ${c(108, 2, 12)}`, 'f #8ce99a M-12 84Q24 60 60 78T132 72V120H-12z', 'f #51cf66 M-12 98Q30 80 70 96T132 92V120H-12z',
    `f #ff8fab ${c(8, 96, 2.8)}`, `f #ffd43b ${c(110, 90, 2.8)}`, `f #ffffff ${c(28, 108, 2.8)}`, `f #ff8fab ${c(94, 108, 2.8)}`),
  HEARTS: behind('Herzen', '#ffe3ec',
    `f #ff8fab ${heart(8, 10, 7)}`, `f #ffa8c5 ${heart(112, 0, 6)}`, `f #ff8fab ${heart(118, 60, 7)}`, `f #ffa8c5 ${heart(0, 66, 6)}`,
    `f #ff8fab ${heart(24, 104, 6)}`, `f #ffa8c5 ${heart(98, 106, 7)}`, `f #ff8fab ${heart(60, -10, 5)}`),
  HALL: behind('Turnhalle', 'linear-gradient(#dbe7f3 0 62%, #e2a95c 62%)',
    'l2 #b08968 M-6-12v76M6-12v76M-10 0h20M-10 14h20M-10 28h20M-10 42h20M-10 56h20 | op=0.7',
    'l2.5 #e03131 M108 64V32h24', 'l1 #e03131 M114 32v32M120 32v32M126 32v32M108 42h24M108 52h24 | op=0.5',
    'l2.5 #ffffff M-12 98h150 | op=0.85', `l2.5 #ffffff ${el(60, 112, 34, 12)} | op=0.85`),
  DISCO: behind('Disco', 'radial-gradient(circle at 50% 20%, #5f3dc4, #1a1033 70%)',
    `f #ff6b6b ${c(8, 20, 7)} | op=0.75 | fx=glow`, `f #ffd43b ${c(110, 10, 6)} | fx=glow`, `f #69db7c ${c(118, 70, 8)} | op=0.65 | fx=glow`,
    `f #4dabf7 ${c(2, 78, 6)} | fx=glow`, `f #ff8fab ${c(30, -8, 5)}`, `f #b197fc ${c(92, 104, 6)} | op=0.7`, `f #ffffff ${c(26, 106, 3)} | op=0.6`),
  AURORA: behind('Nordlicht', 'linear-gradient(#0b1026, #1b2a4a 70%, #24385c)',
    'l10 #69db7c M-16 22q32-28 62-6t84-12 | op=0.5 | fx=glow', 'l7 #3bc9db M-16 38q38-24 72-4t74-10 | op=0.45 | fx=glow',
    'l5 #b197fc M-16 6q32-16 64-2t80-14 | op=0.5', `f #ffffff ${c(8, -10, 1.2)}${c(40, -16, 1)}${c(96, -12, 1.3)}${c(120, 30, 1)}${c(-4, 52, 1.1)}`,
    'f #0b1026 M-12 120V94l22-18 18 14 20-22 26 24 18-12 26 16v26z', 'f #ffffff M36 82l12-12 7 8-5-1-4 5-4-3z | op=0.5'),
  DEEP_SEA: behind('Tiefsee', 'linear-gradient(#0b3b5c, #06243a 55%, #020d18)',
    'f #74c0fc M22-24L-10 122h28z | op=0.12', 'f #74c0fc M84-24l-12 146h32z | op=0.1',
    'f #1c5a80 M8 30q6-5 12 0-6 5-12 0zM20 30l4-3v6zM96 8q5-4 10 0-5 4-10 0zM106 8l3.4-2.6v5.2z',
    'l4 #2b8a3e M4 122q-7-14 2-26t-2-22 | fx=sway | at=4px 122px', 'l4 #2f9e44 M118 122q7-12-2-22t4-20 | fx=sway | at=118px 122px',
    `l1.2 #a5d8ff ${c(104, 30, 3)}${c(110, 18, 2)}${c(12, 62, 2.4)}`,
    `f #63e6be ${c(-2, 6, 1.6)} | fx=glow`, `f #63e6be ${c(118, 66, 1.8)} | fx=glow`, `f #ffe066 ${c(30, -8, 1.4)} | fx=glow`,
    `f #63e6be ${c(92, 104, 1.5)} | fx=glow`, `f #ffe066 ${c(18, 100, 1.3)} | fx=glow`),
  BEACH: behind('Strand', 'linear-gradient(#a5d8ff 0 50%, #4dabf7 50% 66%, #ffe8a1 66%)',
    `f #ffd43b ${c(106, 4, 13)}`, 'l2 #ffffff M-10 80q10-5 20 0t20 0 20 0 20 0 20 0 20 0 20 0 | op=0.8',
    'l5 #a0522d M6 88Q12 54 4 24',
    'f #2f9e44 M4 24q-12-10-16-2 8-2 16 2zM4 24q14-14 28-4-14-2-28 4zM4 24q4-18 20-18-12 6-20 18zM4 24q-4-16-16-18 10 6 16 18z',
    `f #ff922b ${star(102, 100, 7)}`),
  SPOTLIGHT: behind('Scheinwerfer', '#1f2433',
    'f #ffe066 M-6-22L40 118H-40z | op=0.22', 'f #ffe066 M126-22L80 118h80z | op=0.22', 'f #ffffff M60-22L30 118h60z | op=0.12',
    `f #ffe066 ${el(60, 112, 50, 10)} | op=0.3`),
  GRANDSTAND: behind('Volle Tribüne', '#364fc7', crowd()),
  CHECKS: behind('Alles abgehakt', '#e6fcf5',
    'l3 #38d9a9 M-2 6l5 5 9-10M100-6l5 5 9-10M108 50l5 5 9-10M-6 62l5 5 9-10M16 104l5 5 9-10M92 100l5 5 9-10M52-12l5 5 9-10 | op=0.8'),
  SUNDAY: behind('Sonntagssonne', '#fff3bf', rays()),
  TARGET: behind('Zielscheibe', '#ffffff', `l12 #e03131 ${c(60, 48, 64)}`, `l12 #e03131 ${c(60, 48, 40)}`, `f #e03131 ${c(60, 48, 16)}`),
  ROAD: behind('Landstrasse', 'linear-gradient(#a5d8ff 0 48%, #8ce99a 48%)',
    `f #ffd43b ${c(104, 0, 11)}`, 'f #dee2e6 M-10 46l28-30 20 30zM70 46l26-26 34 26z', 'f #495057 M50 46h20l44 74H6z',
    'l3 #ffffff M60 50v70 | dash=8 8'),
  BRICKS: behind('Mauer', '#c0563a', joints()),
  STATION_CLOCK: behind('Bahnhofsuhr', '#f8f9fa',
    `l7 #212529 ${c(60, 48, 65)}`, `l4.5 #212529 ${spokes(60, 48, 49, 59, 12)}`, 'l2.5 #e03131 M60 48L103 5', `f #e03131 ${c(100, 8, 6.5)}`),
  FIREWORKS: behind('Feuerwerk', '#101935',
    burst(14, 6, 15, '#ff6b6b'), burst(108, 0, 17, '#ffd43b'), burst(112, 72, 13, '#69db7c'), burst(4, 76, 11, '#74c0fc'),
    `f #ffffff ${c(34, -10, 1.2)}`, `f #ffffff ${c(86, 106, 1.2)}`),
  DESERT: behind('Wüste', 'linear-gradient(#ffe8b0, #ffd08a 62%, #e9b872 62%)',
    `f #ff922b ${c(100, 4, 13)}`, 'f #d9a05b M-12 98Q30 78 70 94T132 86V120H-12z', 'l7 #2f9e44 M114 88V52M114 72h-9V60M114 66h9v-9'),
  BARN_DOOR: behind('Scheunentor', '#2b1a12',
    'f #ffd43b M20 108q40-10 80 0v12H20z', 'o #c92a2a M-12-24h34v146h-34z', 'o #c92a2a M98-24h34v146H98z',
    'l3 #ffffff M-8-18h26v132H-8zM-8-18l26 66M18-18L-8 48M-8 48l26 66M18 48l-26 66 | op=0.9',
    'l3 #ffffff M102-18h26v132h-26zM102-18l26 66M128-18l-26 66M102 48l26 66M128 48l-26 66 | op=0.9'),
  STARDUST: behind('Sternenstaub', 'radial-gradient(circle at 50% 40%, #5f3dc4, #1b1040 75%)',
    `f #fcc419 ${sparkle(6, 10, 6)} | fx=glow`, `f #fcc419 ${sparkle(112, 2, 5)}`, `f #fcc419 ${sparkle(116, 66, 6)} | fx=glow`,
    `f #fcc419 ${sparkle(2, 70, 4)}`, `f #ffffff ${c(26, -8, 1.5)}`, `f #ffffff ${c(96, 100, 1.5)}`, `f #ffffff ${c(20, 100, 2)}`,
    `f #fcc419 ${sparkle(60, -12, 4)} | fx=glow`),
} satisfies Record<string, Art>;
