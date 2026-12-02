import { Art, c, el, held, rc, shapes, star, worn } from './mascot-art';

/**
 * The gadgets of the achievements that count (ERR-61): every star gives one of its own, the same thing a size
 * bigger than the one before, so that it grows with the stars. What is worn round the neck does not grow: the towel
 * gets a stripe and the sash a pin per star. Which star gives which, the backend says.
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

// --- «Hüetli ufgstellt»: a training cone, as coaches set them up by the dozen -----------------------------------------
const CONE = [0.6, 0.75, 0.9, 1.05, 1.18];
function cone(n: number): Art {
  return worn(named('Hüetli', n), ...sized(CONE[n - 1], 60, 28, 'o #ff922b M47 23L56.5-13h7L73 23z', 'f #ffffff M51.2 7h17.6l2.35 9H48.85z',
    `o #f76707 ${rc(38, 21, 44, 7, 3.5)}`));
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

// --- «Plan ufgange»: a board with the plan that won the match ---------------------------------------------------------------
const BOARD = [0.6, 0.75, 0.9, 1.05, 1.2];
function tactics(n: number): Art {
  const k = BOARD[n - 1];
  // Its left edge stays where it is, so that the big one does not leave the picture
  return held(named('Taktiktafel', n), `translate(${round(-3 + 15 * (k - 1))} ${round(-16 * k)}) rotate(-8) scale(${k})`,
    `o #2b8a3e ${rc(-15, -13, 30, 24, 3)}`, 'l1.2 #ffffff M0-13v24 | op=0.6', `l1.2 #ffffff ${c(0, -1, 4)} | op=0.6`,
    'l2 #ffd43b M-11.5-9l4 4M-7.5-9l-4 4', `l2 #ffffff ${c(9.5, 5.5, 2.4)}`, 'l1.7 #ffd43b M-9 6q8 1 13-8', 'l1.7 #ffd43b M0.6-2.4l3.5-.2.5 3.4');
}

// --- «Krasses Pferd»: a hobby horse that starts small. Its head looks away from the octopus: a mane, a forelock, a
// light muzzle and a red bridle; the biggest one has a golden bridle and a star ---------------------------------------
const HORSE = [0.5, 0.64, 0.78, 0.92, 1.05];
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
  if (n === 5) lines.push(`f #ffd43b ${star(12, -42, 4.2)} | fx=glow`);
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
  CONE_HAT_5: cone(5),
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
  TACTICS_BOARD_5: tactics(5),
  HOBBY_HORSE_1: hobbyHorse(1),
  HOBBY_HORSE_2: hobbyHorse(2),
  HOBBY_HORSE_3: hobbyHorse(3),
  HOBBY_HORSE_4: hobbyHorse(4),
  HOBBY_HORSE_5: hobbyHorse(5),
} satisfies Record<string, Art>;

export const STAR_FRIENDS = {
  CAR_FISH_1: carFish(1),
  CAR_FISH_2: carFish(2),
  CAR_FISH_3: carFish(3),
  CAR_FISH_4: carFish(4),
  CAR_FISH_5: carFish(5),
} satisfies Record<string, Art>;
