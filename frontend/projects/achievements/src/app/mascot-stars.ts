import { Art, c, el, held, rc, shapes, star, turnOf, worn } from './mascot-art';

/**
 * The gadgets of the achievements that count (ERR-61): every star gives one of its own, the same thing a size
 * bigger than the one before, so that it grows with the stars. What is worn round the neck does not grow: the towel
 * gets a stripe and the sash a pin per star. The fifth cone, tactics board and hobby horse have come alive: they are
 * friends that swim round the octopus (ERR-70). The three stars of the draws give three different things (E-256):
 * a shrug (mascot-moves.ts), a glass that is half full, and a scoreboard that came alive. Which star gives which,
 * the backend says.
 */
const INK = '#3b1a12';
const STARS = ['★', '★★', '★★★', '★★★★', '★★★★★'];

/** «Steckenpferd ★★★»: the name of the gadget of the n-th star. */
function named(name: string, n: number): string {
  return `${name} ${STARS[n - 1]}`;
}

const round = (n: number): number => Math.round(n * 100) / 100;

/** Lines of the canvas, `k` times as big around a point. With a transform of their own they can only glow. */
function sized(k: number, x: number, y: number, ...lines: string[]): string[] {
  const t = `translate(${round(x * (1 - k))} ${round(y * (1 - k))}) scale(${k})`;
  return lines.map((line) => `${line} | t=${t}`);
}

/** Lines drawn around one point, set down around another one and `k` times as big. With a transform they only glow. */
function moved(k: number, fromX: number, fromY: number, toX: number, toY: number, ...lines: string[]): string[] {
  return lines.map((line) => `${line} | t=translate(${toX} ${toY}) scale(${k}) translate(${-fromX} ${-fromY})`);
}

/** A face for a thing that came alive: two eyes that look at the octopus, and a smile. */
function face(x: number, y: number, apart: number, smile = INK): string[] {
  return [`f #ffffff ${c(x - apart, y, 2.1)}${c(x + apart, y, 2.1)}`, `f ${INK} ${c(x - apart - 0.5, y, 1.1)}${c(x + apart - 0.5, y, 1.1)}`,
    `l1.1 ${smile} M${x - 2.6} ${y + 3.4}q2.6 1.8 5.2 0`];
}

// --- «Hüetli ufgstellt»: a training cone, as coaches set them up by the dozen -----------------------------------------
const CONE = [0.6, 0.78, 0.96, 1.15];
const CONE_LINES = ['o #ff922b M47 23L56.5-13h7L73 23z', 'f #ffffff M51.2 7h17.6l2.35 9H48.85z', `o #f76707 ${rc(38, 21, 44, 7, 3.5)}`];
function cone(n: number): Art {
  // The fifth one walks on two feet beside the octopus
  if (n === 5) {
    return { name: named('Hüetli', n), shapes: shapes('l2 #f76707 M112.6 104v3.6M119.4 104v3.6', `f ${INK} ${el(111.8, 107.8, 2.4, 1.1)}${el(118.6, 107.8, 2.4, 1.1)}`,
      ...moved(0.7, 60, 28, 116, 104.5, ...CONE_LINES), `f ${INK} ${c(113.2, 93, 1.3)}${c(118.8, 93, 1.3)}`, `l1.1 ${INK} M113.4 97.4q2.6 1.7 5.2 0`) };
  }
  return worn(named('Hüetli', n), ...sized(CONE[n - 1], 60, 28, ...CONE_LINES));
}

// --- «Hallenkilometer»: a towel with a stripe per star, a little longer every time ------------------------------------
function towel(n: number): Art {
  const length = 14 + 3 * n;
  let stripes = '';
  for (let i = 0; i < n; i++) stripes += `M31 ${84 + length - 3 - i * 3}h11`;
  return worn(named('Handtuch', n), `o #f8f9fa M30 84h13v${length}H30z`, 'o #f8f9fa M28 77q32 15 64 0l3 8q-35 16-70 0z',
    `l1.5 ${n === 5 ? '#f08c00' : '#4dabf7'} ${stripes}`);
}

// --- «Sammelfieber»: a sash with a pin per star -------------------------------------------------------------------------
const PINS = [`f #ffd43b ${c(36.5, 83.3, 3)}`, `f #ffffff ${star(51.4, 89, 3.4)}`, `f #74c0fc ${c(69.7, 92.4, 2.6)}`];
function sash(n: number): Art {
  return worn(named('Abzeichen-Schärpe', n), 'o #e64980 M25 70Q44 88 88 89l-2 9Q38 97 22 77z', ...PINS.slice(0, n));
}

// --- «Frühschicht»: from an espresso to a bucket of coffee ------------------------------------------------------------
const CUP = [0.6, 0.8, 1, 1.2, 1.4];
function coffee(n: number): Art {
  const k = CUP[n - 1];
  return held(named('Kafi', n), `translate(0 ${round(-14 * k)}) scale(${k})`, 'l1.8 #ced4da M-3-10q-3-4 0-7 | fx=rise',
    'l1.8 #ced4da M4-10q-3-4 0-7 | fx=rise | wait=-1.4', 'o #ffffff M-9-3h18l-2 16a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3z',
    'f #a0522d M-8 4h16l-1 7h-14z', `o #495057 ${rc(-10.5, -6, 21, 4, 2)}`);
}

// --- «Not great, not terrible»: nobody won, nobody lost (E-256). The second star gives a glass that is exactly half
// full; whether that is half empty, everybody decides for herself ----------------------------------------------------------
const GLASS = held('Halbvolles Glas', 'translate(0 -14)',
  'o #f1f9ff M-8.5-13h17l-2 23.5a2.5 2.5 0 0 1-2.5 2.5h-8a2.5 2.5 0 0 1-2.5-2.5z',
  'f #4dabf7 M-6.2 0h12.4l-.75 9.6a1.6 1.6 0 0 1-1.6 1.6h-7.7a1.6 1.6 0 0 1-1.6-1.6z',
  `f #a5d8ff ${el(0, 0, 6.2, 1.3)}`,
  'l1.3 #ffffff M-4.6-9.6v6 | op=0.9',
  `f #e7f5ff ${c(-2.2, 8.4, 1)} | fx=rise`,
  `f #e7f5ff ${c(2.6, 9, 0.8)} | fx=rise | wait=-1.4`);

// --- The third star gives a scoreboard that came alive. It shows 10:10, and the match on it goes on: one side scores,
// the other one catches up, and it is a draw again; after 13:13 the next match begins at 10:10. Where nothing moves
// it shows 10:10 ---------------------------------------------------------------------------------------------------------
const LED = '#ffd43b';
/**
 * The digits of the display: how big one is, the gap between two, and how far a score stands from the colon in the
 * middle of the board. A «1» is only a line and takes no width.
 */
const DIGITS = { y: 81.6, w: 5.4, h: 8.4, gap: 1.9, colon: 116, off: 2 };
/** The seven lines of a digit: top, the two on the right, bottom, the two on the left, middle. */
const LINES: Record<string, (x: number, y: number, w: number, half: number) => string> = {
  a: (x, y, w) => `M${x} ${y}h${w}`,
  b: (x, y, w, half) => `M${round(x + w)} ${y}v${half}`,
  c: (x, y, w, half) => `M${round(x + w)} ${y + half}v${half}`,
  d: (x, y, w, half) => `M${x} ${y + 2 * half}h${w}`,
  e: (x, y, _w, half) => `M${x} ${y + half}v${half}`,
  f: (x, y, _w, half) => `M${x} ${y}v${half}`,
  g: (x, y, w, half) => `M${x} ${y + half}h${w}`,
};
/** Which lines are lit for a digit. The scores of the board need no more than these. */
const LIT: Record<string, string> = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd' };

/** The lines of a number, from `x` to the right; and how wide it is. */
function number(value: number, x: number): { d: string; width: number } {
  let d = '';
  let at = x;
  for (const digit of `${value}`) {
    const w = digit === '1' ? 0 : DIGITS.w;
    d += LIT[digit].split('').map((line) => LINES[line](round(at), DIGITS.y, w, DIGITS.h / 2)).join('');
    at += w + DIGITS.gap;
  }
  return { d, width: at - DIGITS.gap - x };
}

/** A score on the display, as the lines of its digits: `score(10, 10)` is 10:10, the two numbers close to the colon. */
export function score(home: number, away: number): string {
  const left = DIGITS.colon - DIGITS.off - number(home, 0).width;
  return number(home, left).d + number(away, DIGITS.colon + DIGITS.off).d;
}

/** The match on the board, turn by turn (FRAMES in mascot-art.ts): it begins as a draw and always ends as one. */
export const MATCH: [number, number][] = [[10, 10], [10, 10], [11, 10], [11, 11], [11, 12], [12, 12], [13, 12], [13, 13]];
/** Covers the two scores of the display, not the colon between them. */
const BLANK = `${rc(102.7, 80.6, 12.3, 10.3)}${rc(117, 80.6, 12.3, 10.3)}`;

function scoreboard(): Art {
  const [first, ...later] = MATCH;
  const frames = later.flatMap(([home, away], i) =>
    // The turns that show what stands there anyway need no frame
    home === first[0] && away === first[1] ? [] : [`f #212529 ${BLANK} | fx=frame | wait=${turnOf(i + 1)}`, `l1.1 ${LED} ${score(home, away)} | fx=frame | wait=${turnOf(i + 1)}`]);
  return {
    name: 'Anzeigetafel',
    // Its digits would not read mirrored
    upright: true,
    shapes: shapes(
      `l1.8 ${INK} M111 100v6.4M121 100v6.4`, `l2.2 ${INK} M109.2 106.8h3.6M119.2 106.8h3.6`,
      `o #ff6b6b ${c(116, 77.4, 2)} | fx=glow`,
      `o #495057 ${rc(100, 78, 32, 23, 3)}`, `f #212529 ${rc(102, 80, 28, 11.5, 1.5)}`,
      `l1.1 ${LED} ${score(...first)}`, `f ${LED} ${c(116, 84, 0.75)}${c(116, 87.6, 0.75)} | fx=glow`,
      ...frames,
      // It looks straight ahead: it shows the same face on both sides of the octopus
      `f #ffffff ${c(112, 95.2, 2.1)}${c(120, 95.2, 2.1)}`, `f ${INK} ${c(112, 95.4, 1.1)}${c(120, 95.4, 1.1)}`, 'l1.1 #ffffff M113.6 98.4h4.8',
    ),
  };
}

// --- «Plan uufgange»: a board with the plan that won the match ---------------------------------------------------------------
const BOARD = [0.6, 0.8, 1, 1.2];
function tactics(n: number): Art {
  // The fifth one has legs and a face, and still shows the plan
  if (n === 5) {
    return { name: named('Taktiktafel', n), shapes: shapes(`l1.8 ${INK} M111.5 100v6M120.5 100v6`, `l2.2 ${INK} M109.6 106.4h3.4M118.6 106.4h3.4`,
      `o #2b8a3e ${rc(104.5, 83.5, 23, 17.5, 2.8)}`, 'l1.1 #ffffff M116 83.5v17.5 | op=0.45', 'l1.5 #ffd43b M106.8 85.8l2.6 2.6M109.4 85.8l-2.6 2.6',
      `l1.4 #ffffff ${c(124, 98, 1.6)}`, 'l1.2 #ffd43b M107 98.5q3-.5 4.5-2.5', ...face(116, 91.5, 3.8, '#ffffff')) };
  }
  const k = BOARD[n - 1];
  // Its left edge stays where it is, so that the big one does not leave the picture
  return held(named('Taktiktafel', n), `translate(${round(-3 + 15 * (k - 1))} ${round(-16 * k)}) rotate(-8) scale(${k})`,
    `o #2b8a3e ${rc(-15, -13, 30, 24, 3)}`, 'l1.2 #ffffff M0-13v24 | op=0.6', `l1.2 #ffffff ${c(0, -1, 4)} | op=0.6`,
    'l2 #ffd43b M-11.5-9l4 4M-7.5-9l-4 4', `l2 #ffffff ${c(9.5, 5.5, 2.4)}`, 'l1.7 #ffd43b M-9 6q8 1 13-8', 'l1.7 #ffd43b M0.6-2.4l3.5-.2.5 3.4');
}

// --- «Krasses Pferd»: a hobby horse that starts small. Its head looks away from the octopus: a mane, a forelock, a
// light muzzle and a red bridle; the biggest one has a golden bridle and a star ---------------------------------------
const HORSE = [0.5, 0.68, 0.86, 1.05];
function hobbyHorse(n: number): Art {
  const bridle = n === 5 ? '#fcc419' : '#e03131';
  const lines = [
    'l3.4 #a0522d M2 8V-13',
    // Mane behind the neck, an ear, then the head and neck
    'o #6b4226 M3-39C12-37 14-24 11-11.5L7-12C9-20 9-28 5-34z',
    'o #c98a5a M-1.5-36.5l1.5-8.5 6 6.5z',
    'o #c98a5a M-4-12C-4-16-4-19-5-21L-12-14.5C-14-12.5-18-14-18-17.5-18-19-17.5-20.5-16.5-21.5L-5-36C-2-39.5 5-38.5 7-33 9-27 9-19 8-12z',
    'o #ecd0ad M-12-14.5C-14-12.5-18-14-18-17.5-18-19-17.5-20.5-16.5-21.5L-13.4-25.4-8.7-17.6z',
    'o #6b4226 M-3.5-37.5C-8-36.5-10.5-33-10.5-28.5-7.5-29.5-4.5-32-2.5-36z',
    // The bridle: a noseband on the seam of the muzzle, a strap up to the ear, and a band where the stick begins
    `l2.2 ${bridle} M-13.4-25.4L-8.7-17.6`,
    `l1.6 ${bridle} M-11-21.5L1.5-33.5`,
    `o ${bridle} ${rc(-5.4, -14.6, 15, 4, 2)}`,
    `f ${INK} ${c(-4.4, -28.4, 2)}`,
    `f #ffffff ${c(-5, -29.1, 0.7)}`,
    `f #8a5a36 ${c(-16, -18.3, 1)}`,
    `l1 ${INK} M-16.6-15.3q2 .9 3.7-.7`,
  ];
  // The fifth one hops beside the octopus on its stick, with a golden bridle and a star
  if (n === 5) {
    return { name: named('Steckenpferd', n), shapes: shapes(...moved(0.62, 0, 0, 117, 103.5, ...lines, `f #ffd43b ${star(12, -42, 4.6)} | fx=glow`)) };
  }
  return held(named('Steckenpferd', n), `scale(${HORSE[n - 1]})`, ...lines);
}

// --- «Tour de Mc»: a fish that is a car. It looks to the left, where it drives ---------------------------------------------
const CAR = [7.5, 9, 10.5, 12, 13.5];
function carFish(n: number): Art {
  const rx = CAR[n - 1];
  const ry = round(rx * 0.56);
  const x = 116;
  const y = 96 - ry * 0.3;
  const wheel = round(rx * 0.24);
  const lines = [
    // Tail fin, cabin with its window, body
    `o #c92a2a M${x + rx - 1.5} ${y}l${round(rx * 0.6)} ${round(-rx * 0.5)}q-2 ${round(rx * 0.5)} 0 ${rx}z`,
    `o #e03131 M${round(x - rx * 0.5)} ${round(y - ry * 0.6)}q${round(rx * 0.2)} ${round(-ry * 1.05)} ${round(rx * 0.55)} ${round(-ry * 1.05)}t${round(rx * 0.55)} ${round(ry * 1.05)}z`,
    `f #c5f6fa M${round(x - rx * 0.32)} ${round(y - ry * 0.8)}q${round(rx * 0.12)} ${round(-ry * 0.62)} ${round(rx * 0.37)} ${round(-ry * 0.62)}t${round(rx * 0.37)} ${round(ry * 0.62)}z`,
    `o #e03131 ${el(x, y, rx, ry)}`,
    `f #ffffff ${rc(round(x - rx * 0.55), round(y + ry * 0.2), round(rx * 1.2), round(ry * 0.22))} | op=0.55`,
    // Eye, smile and a headlight at the front
    `f #ffffff ${c(round(x - rx * 0.55), round(y - ry * 0.2), round(1.3 + rx * 0.1))}`,
    `f ${INK} ${c(round(x - rx * 0.55 - 0.4), round(y - ry * 0.2), round(0.7 + rx * 0.05))}`,
    `l1.1 ${INK} M${round(x - rx + 1.4)} ${round(y + ry * 0.4)}q1.8 1.4 3.6 .1`,
    `f #ffd43b ${c(round(x - rx + 0.4), round(y - ry * 0.05), round(0.8 + rx * 0.05))} | fx=glow`,
    // Two wheels
    `o #343a40 ${c(round(x - rx * 0.45), round(y + ry), wheel)}`,
    `o #343a40 ${c(round(x + rx * 0.45), round(y + ry), wheel)}`,
    `f #dee2e6 ${c(round(x - rx * 0.45), round(y + ry), round(wheel * 0.4))}${c(round(x + rx * 0.45), round(y + ry), round(wheel * 0.4))}`,
  ];
  return { name: named('Autofisch', n), shapes: shapes(...lines) };
}

export const STAR_HATS = {
  CONE_HAT_1: cone(1),
  CONE_HAT_2: cone(2),
  CONE_HAT_3: cone(3),
  CONE_HAT_4: cone(4),
} satisfies Record<string, Art>;

export const STAR_NECKS = {
  TOWEL_1: towel(1),
  TOWEL_2: towel(2),
  TOWEL_3: towel(3),
  TOWEL_4: towel(4),
  TOWEL_5: towel(5),
  SASH_1: sash(1),
  SASH_2: sash(2),
  SASH_3: sash(3),
} satisfies Record<string, Art>;

export const STAR_HANDS = {
  COFFEE_1: coffee(1),
  COFFEE_2: coffee(2),
  COFFEE_3: coffee(3),
  COFFEE_4: coffee(4),
  COFFEE_5: coffee(5),
  TACTICS_BOARD_1: tactics(1),
  TACTICS_BOARD_2: tactics(2),
  TACTICS_BOARD_3: tactics(3),
  TACTICS_BOARD_4: tactics(4),
  HOBBY_HORSE_1: hobbyHorse(1),
  HOBBY_HORSE_2: hobbyHorse(2),
  HOBBY_HORSE_3: hobbyHorse(3),
  HOBBY_HORSE_4: hobbyHorse(4),
  HALF_FULL_GLASS: GLASS,
} satisfies Record<string, Art>;

export const STAR_FRIENDS = {
  CAR_FISH_1: carFish(1),
  CAR_FISH_2: carFish(2),
  CAR_FISH_3: carFish(3),
  CAR_FISH_4: carFish(4),
  CAR_FISH_5: carFish(5),
  // The fifth star of these three is a friend
  CONE_HAT_5: cone(5),
  TACTICS_BOARD_5: tactics(5),
  HOBBY_HORSE_5: hobbyHorse(5),
  // The third star of the draws
  SCOREBOARD: scoreboard(),
} satisfies Record<string, Art>;
