import { Art, Background, c, el, heart, Shape, shape, shapes, Skin, sparkle, star } from './mascot-art';

/** The colours and designs of the octopus, and what stands behind it (ERR-61). */

/** A light band over the forehead and a shade under the chin: what makes a skin look like metal. */
const HIGH = 'M27 46C30 26 44 14 60 14s30 12 33 32C80 34 40 34 27 46z';
const LOW = 'M25 66c8 13 22 16 35 16s27-3 35-16c-10 9-22 11-35 11s-25-2-35-11z';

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
  DOTTY: colour('Konfetti-Tupfen', '#fff3e0', '#c98a5a', '#ffffff', '#fff3e0', {
    pattern: shapes(
      `f #ff6b6b ${c(38, 36, 4)}`, `f #4dabf7 ${c(60, 23, 4.5)}`, `f #69db7c ${c(81, 37, 4)}`, `f #b197fc ${c(29, 51, 3)}`,
      `f #ff922b ${c(91, 52, 3)}`, `f #ffd43b ${c(74, 21, 3)}`, `f #ff8fab ${c(60, 42, 3)}`, `f #4dabf7 ${c(46, 78, 3)}`,
      `f #ff6b6b ${c(76, 78, 3)}`,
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
  PINSTRIPE: colour('Nadelstreifen', '#26355e', '#111a35', '#51639a', '#26355e', {
    ink: '#e8ecff',
    eye: '#ffe9a8',
    pattern: shapes('l1.2 #8fa2e0 M34 36V74M42 23V80M51 15.5V82.5M60 13.5V83M69 15.5V82.5M78 23V80M86 36V74 | op=0.7'),
  }),
  DIPLOMAT: colour('Weltkugel', '#3b9be0', '#1b5e9b', '#b8ddff', '#3b9be0', {
    pattern: shapes(
      'f #51cf66 M33 31q8-8 16-4 4 6-2 10-4 6-10 4-6-4-4-10z', 'f #51cf66 M70 21q10 0 14 8-2 6-8 4-8-2-6-12z',
      'f #51cf66 M62 75q8-6 16-2-2 7-10 7-6 0-6-5z', 'f #51cf66 M26 60q4-2 6 2 0 6-4 8-3-4-2-10z',
    ),
  }),
  PEARL: colour('Perlmutt', '#f3efff', '#a79fd0', '#ffffff', '#e6dcff', {
    fx: 'aura',
    pattern: shapes(`f #ffffff ${HIGH} | op=0.85`, `f #c9b8ff ${LOW} | op=0.4`),
  }),
  MYSTIC: colour('Zaubernebel', '#7b2cbf', '#240046', '#e0aaff', '#9d4edd', {
    ink: '#f3e8ff',
    eye: '#ffe9a8',
    pattern: shapes(
      `f #e0aaff ${HIGH} | op=0.3`, `f #3c096c ${LOW} | op=0.55`, `f #ffe9a8 ${sparkle(35, 41, 3.5)} | fx=glow`,
      `f #ffe9a8 ${sparkle(85, 35, 3)} | fx=glow`, `f #ffe9a8 ${sparkle(80, 74, 2.5)}`, `f #ffe9a8 ${sparkle(30, 62, 2.5)}`,
    ),
  }),
  MARBLE: colour('Marmor', '#eceff1', '#90a4ae', '#ffffff', '#eceff1', {
    pattern: shapes('l1.3 #90a4ae M30 40q10 4 14 14t12 14M70 16q-2 10 6 16t10 14M40 80q8-6 18-4M86 60q-6 4-6 12 | op=0.7'),
  }),
  STEEL: colour('Ritterstahl', '#adb5bd', '#495057', '#ffffff', '#ced4da', {
    pattern: shapes(
      `f #ffffff ${HIGH} | op=0.55 | fx=glow`, `f #495057 ${LOW} | op=0.35`, `f #6c757d ${c(29, 56, 1.8)}`,
      `f #6c757d ${c(91, 56, 1.8)}`, `f #6c757d ${c(60, 17, 1.8)}`,
    ),
  }),
  HOLOGRAM: colour('Hologramm', '#5ee7f2', '#1098ad', '#c5f6fa', '#5ee7f2', {
    opacity: 0.72,
    fx: 'flicker',
    pattern: shapes('l1.5 #ffffff M36 24H84M28 34H92M24.5 44H95.5M23 54H97M23.5 64H96.5M30 74H90 | op=0.45'),
  }),
  COSMOS: colour('Sternenhimmel', '#5f3dc4', '#1b1040', '#b197fc', '#5f3dc4', {
    ink: '#efe9ff',
    eye: '#fff3bf',
    pattern: shapes(
      `f #150a3d ${LOW} | op=0.55`, `f #fff3bf ${sparkle(37, 31, 4)} | fx=glow`, `f #ffffff ${c(53, 20, 1.3)}`,
      `f #ffffff ${c(81, 28, 1.6)}`, `f #fff3bf ${sparkle(87, 48, 3)} | fx=glow`, `f #ffffff ${c(30, 52, 1.3)}`,
      `f #ffffff ${c(72, 77, 1.4)}`, `f #fff3bf ${sparkle(40, 75, 2.6)}`, `f #ffffff ${c(67, 18, 1)}`,
    ),
  }),
  // --- A title, worn only while it is held (ERR-66) ---------------------------------------------------------------
  MVP_STAR: colour('MVP-Stern', '#1c7ed6', '#0b4a8a', '#74c0fc', '#1c7ed6', {
    ink: '#ffffff',
    eye: '#fff3bf',
    fx: 'aura',
    pattern: shapes(
      `o #ffd43b ${star(60, 31, 11)}`, `f #fff7cf ${star(60, 31, 5)} | fx=glow`, `f #ffd43b ${sparkle(33, 44, 3.5)} | fx=glow`,
      `f #ffd43b ${sparkle(87, 42, 3)}`, `f #ffd43b ${sparkle(80, 74, 2.5)} | fx=glow`,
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
