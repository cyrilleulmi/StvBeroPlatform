import { Art, c, el, rc, shapes, sparkle, star } from './mascot-art';

/**
 * The floorball stick the octopus always holds (ERR-69), in three parts that are picked one by one: the blade, the
 * shaft with its grip tape, and what sits on the upper end.
 *
 * The octopus holds it outwards. The parts are measured on a stick that stands at the left with its blade to the
 * right, and are drawn turned round (`OUT`) and leaning more (`LEAN`): for the left side of the picture the shaft
 * goes from its upper end beside the head out to the floor, and the blade lies on the floor and points on outwards.
 * On the right side it shows mirrored. The lowered outer arm grips it at `STICK_HAND`.
 */
const SHAFT = 'M4 24L10 104';
/** The lower end of the measured shaft: the stick is turned and leant around it. */
const HEEL = { x: 10, y: 104 };
/** Turns the measured stick round, so that what pointed inwards points outwards. */
const OUT = 'translate(16 0) scale(-1 1)';
/** How many degrees further than measured the shaft leans away from the blade. */
const LEAN = 7;
const SHAFT_OUT = `${OUT} rotate(${-LEAN} ${HEEL.x} ${HEEL.y})`;
/** A blade is drawn a little larger than it is measured, around its heel: so it reads as a blade at any size. */
const BLADE_OUT = `${OUT} translate(8 110) scale(1.1) translate(-8 -110)`;

/** Where a measured point of the shaft is drawn. */
function drawn(x: number, y: number): { x: number; y: number } {
  const angle = (-LEAN * Math.PI) / 180;
  const [dx, dy] = [x - HEEL.x, y - HEEL.y];
  const turned = HEEL.x + dx * Math.cos(angle) - dy * Math.sin(angle);
  const tenth = (n: number): number => Math.round(n * 10) / 10;
  return { x: tenth(16 - turned), y: tenth(HEEL.y + dx * Math.sin(angle) + dy * Math.cos(angle)) };
}

export const STICK_TOP = drawn(4, 24);
export const STICK_HAND = drawn(...on(78));
const TAPE = 'M4 24L5.65 46';
const INK = '#3b1a12';
/** The outline of a blade: a rounded heel at the shaft, a flat lower edge on the floor, a round toe. */
const BLADE = 'M8 99.5q-3.5 6 .5 10.5h24q6.5 0 6.5-4.5t-6.5-4.5q-9 .5-13-2.5z';

/** What a floorball blade is known by: two rows of openings. */
function holes(colour: string): string {
  let d = '';
  for (let i = 0; i < 5; i++) {
    const x = 12.6 + i * 4.7;
    d += rc(x, 102.3 + i * 0.28, 3, 2, 0.6) + rc(x, 105.9 + i * 0.06, 3, 2.1, 0.6);
  }
  return `f ${colour} ${d}`;
}

function blade(name: string, fill: string, hole: string, ...more: string[]): Art {
  return { name, shapes: shapes(`o ${fill} ${BLADE}`, holes(hole), ...more).map((s) => ({ ...s, t: BLADE_OUT })) };
}

/** A shaft with a grip tape wound round its upper end and a knob on top. */
function grip(name: string, shaft: string, tape: string, ...more: string[]): Art {
  return {
    name,
    shapes: shapes(
      `l7.6 ${INK} ${SHAFT}`, `l5 ${shaft} ${SHAFT}`, ...more, `l8.8 ${INK} ${TAPE}`, `l6.2 ${tape} ${TAPE}`,
      'l1 #00000050 M1.2 28.6l5.8 2.6M1.6 34.2l5.8 2.6M2 39.8l5.8 2.6', `o ${tape} ${c(3.9, 22.6, 3.5)}`,
    ).map((s) => ({ ...s, t: SHAFT_OUT })),
  };
}

/**
 * Something on the upper end of the stick, drawn around that end at 0/0 and reaching upwards. It stands upright, and
 * what flies from it (a flag, the tail of a comet) flies outwards, to the left.
 */
function topper(name: string, ...lines: string[]): Art {
  return { name, shapes: shapes(...lines) };
}

/** A point of the measured shaft at the height `y`. */
function on(y: number): [number, number] {
  return [Math.round((4 + (6 * (y - 24)) / 80) * 10) / 10, y];
}

/** Short strokes across the shaft, e.g. the stripes of a candy cane. */
function across(colour: string, width: number, from: number, to: number, step: number, slope: number): string {
  let d = '';
  for (let y = from; y <= to; y += step) {
    const [x] = on(y);
    d += `M${x - 2.1} ${y - slope}l4.2 ${2 * slope}`;
  }
  return `l${width} ${colour} ${d}`;
}

/** Flames that lick up from the shaft at these heights, to one side (-1 the left, 1 the right). */
function tongues(heights: number[], side: number, size = 1): string {
  return heights
    .map((y) => {
      const [x] = on(y);
      const far = Math.round((x + side * 7 * size) * 10) / 10;
      const tip = Math.round((x + side * 4.4 * size) * 10) / 10;
      return `M${x} ${y + 3 * size}Q${far} ${y} ${tip} ${y - 9 * size}Q${Math.round((x + side * 1.6 * size) * 10) / 10} ${y - 3 * size} ${x} ${y - 4 * size}z`;
    })
    .join('');
}

function cross(cx: number, cy: number, length: number, width: number): string {
  return rc(cx - width / 2, cy - length / 2, width, length) + rc(cx - length / 2, cy - width / 2, length, width);
}

export const BLADES = {
  CLASSIC_BLADE: blade('Weisse Schaufel', '#ffffff', '#adb5bd'),
  BLACK_BLADE: blade('Schwarze Schaufel', '#343a40', '#868e96'),
  RED_BLADE: blade('Rote Schaufel', '#e03131', '#7a1414'),
  BLUE_BLADE: blade('Blaue Schaufel', '#1c7ed6', '#0b3d6e'),
  PINK_BLADE: blade('Pinke Schaufel', '#ff6b9d', '#a61e4d'),
  NEON_BLADE: blade('Neongelbe Schaufel', '#d8f520', '#5c940d', 'l1.4 #ffffff M12 101.2h14 | op=0.7'),
  ICE_BLADE: blade('Eisschaufel', '#c5f6fa', '#3bc9db', 'f #ffffff M12 110l1.5 4 1.5-4zM20 110l1.5 5 1.5-5zM28 110l1.5 3.4 1.5-3.4z',
    'l1.4 #ffffff M11 101.4h12 | op=0.9', `f #ffffff ${sparkle(38, 97, 3.4)} | fx=glow`, `f #ffffff ${sparkle(24, 95.5, 2.2)} | fx=glow`),
  FLAME_BLADE: blade('Flammenschaufel', '#ff922b', '#c92a2a',
    'f #ff6b00 M13 99.4q0-7 4-10 0 5 3.4 6 0-5 4-8 1 6 4.6 8 1-4 3-5 2 6-1 10z | fx=glow',
    'f #ffd43b M16 99.6q0-4 2.6-6 0 3 2.6 4 0-3 2.8-5 .6 4 3 5.4.6-2 1.8-2.8 1 3-.6 5.6z'),
  RAINBOW_BLADE: blade('Regenbogenschaufel', '#ffffff', '#00000000',
    `f #ff6b6b ${rc(10, 101.2, 4.6, 7.8, 1)}`, `f #ffa94d ${rc(14.8, 101.6, 4.6, 7.4, 1)}`, `f #ffd43b ${rc(19.6, 102, 4.6, 7, 1)}`,
    `f #69db7c ${rc(24.4, 102.4, 4.6, 6.6, 1)}`, `f #4dabf7 ${rc(29.2, 102.6, 4.6, 6.4, 1)}`, `f #b197fc ${rc(34, 103, 3, 5.4, 1)}`,
    holes('#ffffffaa'), `f #ffffff ${sparkle(40, 98, 3.2)} | fx=glow`),
  GOLDEN_BLADE: blade('Goldene Schaufel', '#ffd43b', '#b17a00', 'l1.4 #fff7cf M11 101.4h13 | op=0.9',
    `f #ffffff ${sparkle(38.5, 98, 3.6)} | fx=glow`, `f #fff3bf ${sparkle(25, 95.5, 2.4)} | fx=glow`),
  // Charred, with embers in its openings and flames on it: the blade of the burning stick (E-234)
  EMBER_BLADE: blade('Glutschaufel', '#343a40', '#ff922b',
    'f #ff6b00 M10 100q-2-9 3.4-14 0 6 3.6 8 0-8 5.4-12 1 8 5 11 1-5 3.6-7 3.4 8-1 14z | fx=glow',
    'f #ffd43b M14 100q-1-5 2.4-8 0 4 2.8 5 0-5 3.4-7 .6 5 3.2 7 .6-2.6 2-3.6 1.6 4-.4 6.6z | fx=glow | wait=-0.8',
    'l1.2 #ff922b M11 101.4h14 | op=0.9', `f #ffd43b ${sparkle(39, 96, 3)} | fx=glow`, `f #ff922b ${sparkle(30, 84, 2.2)} | fx=glow | wait=-1.2`),
  SWORD_BLADE: blade('Klingenschaufel', '#dee2e6', '#868e96', 'f #f8f9fa M32 101q9 0 11 4.5-2 4.5-11 4.5 5-4.5 0-9z',
    'l1.2 #ffffff M11 101.4h20 | op=0.9', `f #ffffff ${sparkle(43, 100, 3)} | fx=glow`),
  LASER_BLADE: blade('Laserschaufel', '#5ee7f2', '#0b7285', `l2.4 #c5f6fa ${BLADE} | op=0.8 | fx=glow`,
    `f #ffffff ${sparkle(40, 98, 3)} | fx=glow`),
} satisfies Record<string, Art>;

export const GRIPS = {
  CLASSIC_GRIP: grip('Schwarzer Stock', '#343a40', '#f1f3f5'),
  WHITE_GRIP: grip('Weisser Stock', '#f8f9fa', '#343a40'),
  RED_GRIP: grip('Roter Stock', '#e03131', '#ffffff'),
  BLUE_GRIP: grip('Blauer Stock', '#1c7ed6', '#ffffff'),
  GREEN_GRIP: grip('Grüner Stock', '#2f9e44', '#ffffff'),
  PINK_GRIP: grip('Pinker Stock', '#ff6b9d', '#ffffff'),
  WOOD_GRIP: grip('Holzstock', '#c98a5a', '#5a2d0c', 'l0.8 #8a5a2b M6.4 52l1.4 20M8.2 78l1 18 | op=0.8'),
  CARBON_GRIP: grip('Carbon', '#212529', '#e03131', across('#5c636a', 0.9, 51, 99, 4, 1.4), across('#5c636a', 0.9, 53, 97, 4, -1.4)),
  CANDY_GRIP: grip('Zuckerstange', '#ffffff', '#e03131', across('#e03131', 2.4, 52, 100, 8, 1.6)),
  GOLD_GRIP: grip('Goldstock', '#ffd43b', '#fff3bf', 'l1.2 #fff7cf M6.2 50L10 100 | op=0.9', `f #ffffff ${sparkle(13, 62, 3)} | fx=glow`,
    `f #ffffff ${sparkle(3, 88, 2.4)} | fx=glow`),
  FRESH_GRIP: grip('Frisches Griffband', '#343a40', '#ff922b', `f #ffffff ${sparkle(11, 33, 2.6)} | fx=glow`),
  BURNING_GRIP: grip('Brennender Stock', '#343a40', '#e8590c', 'l8 #ff6b00 M5.9 49L10 104 | op=0.3 | fx=glow', 'l1.8 #ffd43b M5.9 49L10 104 | fx=glow',
    `f #ff6b00 ${tongues([56, 72, 88], -1)} | fx=glow`, `f #ff6b00 ${tongues([64, 80, 96], 1)} | fx=glow | wait=-0.9`,
    `f #ffd43b ${tongues([60, 84], -1, 0.6)}${tongues([70, 92], 1, 0.6)} | fx=glow | wait=-0.4`),
  SWISS_GRIP: grip('Schweizer Stock', '#e03131', '#ffffff', `f #ffffff ${cross(...on(58), 4.6, 1.5)}${cross(...on(74), 4.6, 1.5)}${cross(...on(92), 4.6, 1.5)}`),
  SCEPTRE: grip('Zepter', '#ffd43b', '#7048e8', 'l2.2 #f08c00 M3.4 49.5h5.6M5 70h5.6M6.4 90h5.6', `f #e03131 ${c(6.2, 49.5, 1.3)}`,
    `f #1c7ed6 ${c(7.8, 70, 1.3)}`, `f #2f9e44 ${c(9.2, 90, 1.3)}`, `f #ffffff ${sparkle(13, 60, 2.6)} | fx=glow`),
  LASER_GRIP: grip('Laserstock', '#5ee7f2', '#495057', 'l7 #5ee7f2 M5.9 49L10 104 | op=0.35 | fx=glow', 'l1.6 #ffffff M5.9 49L10 104 | fx=glow',
    'l1.4 #adb5bd M1.4 44.6h8.6'),
} satisfies Record<string, Art>;

export const TOPPERS = {
  RIBBON: topper('Schleife', 'l2 #e64980 M-1-1l-3.4 8M1-1l3.4 8', 'o #f783ac M0-4l-9-5v10zM0-4l9-5v10z', `o #e64980 ${c(0, -4, 2.4)}`),
  FEATHER: topper('Feder', 'o #74c0fc M0-2C-9-9-7-24 2-31 9-23 8-10 0-2z | fx=sway | at=0px -2px',
    'l1.2 #1c7ed6 M0-2Q1-17 2-30 | fx=sway | at=0px -2px',
    'l0.8 #1c7ed6 M-3.4-9l3.6-2.2M-3.8-15.4l4.6-2.8M4.6-10l-3.6-1.6M5.6-17l-4-1.8M-1.6-23l3-2 | fx=sway | at=0px -2px'),
  PENNANT: topper('Wimpel', 'l1.6 #868e96 M0-2V-24', 'o #ffd43b M0-24l-14 4.5 14 5z', `f #e03131 ${c(-4.4, -19.5, 1.8)}`),
  BELL: topper('Glöggli', 'l1.4 #868e96 M0-2v-3', 'o #ffd43b M-7-5q0-12 7-12t7 12l2 3h-18z | fx=sway | at=0px -17px',
    `f #a0522d ${c(0, -1.2, 2)} | fx=sway | at=0px -17px`, 'l1.2 #fff7cf M-3-13q1-2.6 3-3 | fx=sway | at=0px -17px'),
  STAR_TOPPER: topper('Stern', `o #ffd43b ${star(0, -11, 9)} | fx=glow`, `f #fff7cf ${star(0, -11, 4)}`),
  PROPELLER: topper('Propeller', 'l1.6 #868e96 M0-2v-5', `o #ff6b6b ${el(-7, -8, 7, 2.6)} | fx=spin | at=0px -8px`,
    `o #4dabf7 ${el(7, -8, 7, 2.6)} | fx=spin | at=0px -8px`, `f #343a40 ${c(0, -8, 2.2)}`),
  TORCH: topper('Fackel', 'o #a0522d M-4.4-2h8.8l-1.6-7h-5.6z', 'o #ff922b M0-29q8 8 5.6 14.4a5.6 5.6 0 0 1-11.2 0Q-8-21 0-29z | fx=glow',
    'f #ffd43b M0-21q4 4.4 2.8 7.6a2.8 2.8 0 0 1-5.6 0Q-4-16.6 0-21z'),
  DISCO_BALL: topper('Discokugel', 'l1.4 #868e96 M0-2v-2', `o #ced4da ${c(0, -12, 8.5)}`,
    'l0.8 #868e96 M-8.5-12h17M0-20.5v17M-7-16.6h14M-7-7.4h14M-4.2-19.4q-3.4 7.4 0 14.8M4.2-19.4q3.4 7.4 0 14.8',
    `f #ffffff ${sparkle(-12, -20, 3.6)} | fx=glow`, `f #74c0fc ${sparkle(11.5, -5, 3)}`, `f #ff8fab ${sparkle(12, -21, 2.6)} | fx=glow`),
  SWISS_FLAG: topper('Schweizerfähnli', 'l1.6 #868e96 M0-2V-25', `o #e03131 ${rc(-14, -25.5, 14, 14, 1.2)}`,
    `f #ffffff ${cross(-7, -18.5, 8.6, 2.8)}`),
  ORB: topper('Reichsapfel', `o #ffd43b ${c(0, -9, 7)}`, 'l1.6 #f08c00 M-7-9h14M0-16v14', 'l2.2 #f08c00 M0-16v-8M-3.4-20.6h6.8',
    `f #e03131 ${c(0, -9, 2)}`, `f #ffffff ${sparkle(8.5, -18, 2.6)} | fx=glow`),
  COMET: topper('Komet', 'f #b197fc M3-7L-20-30l8 20z | op=0.5', 'f #fff3bf M2.4-8L-14-25l5.4 13.6z | op=0.7 | fx=glow',
    `o #ffd43b ${star(2, -10, 7)} | fx=glow`, `f #ffffff ${sparkle(-15, -16, 2.6)} | fx=glow`, `f #ffffff ${c(-8, -28, 1.2)}`),
} satisfies Record<string, Art>;
