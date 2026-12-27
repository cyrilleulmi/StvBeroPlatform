import { Art, c, el, heart, Move, Particles, rc, shapes, sparkle, star } from './mascot-art';

/**
 * What the octopus does when it is tapped (ERR-71). A move names its animation (mascot.css, `m-<css>`), how long the
 * whole thing takes, and what flies around meanwhile: particles on the canvas of the octopus, by the way they move.
 *
 * - `rise`: from where they are drawn upwards, one after the other
 * - `fall`: from above the picture downwards
 * - `burst`: from the middle (60/48) outwards in all directions, in three waves
 * - `shot`: from the blade of the stick, which points outwards, back across the picture; drawn for a stick on the left
 * - `cloud`: they swell where they are and fade
 * - `flash`: a light that fills the picture and fades
 */
function move(name: string, css: string, ms: number, ...parts: Particles[]): Art {
  return { name, move: { css, ms, parts } satisfies Move };
}

/** The same shape at several places. */
function each(places: [number, number][], draw: (x: number, y: number, i: number) => string): string[] {
  return places.map(([x, y], i) => draw(x, y, i));
}

const COLOURS = ['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#b197fc', '#ff8fab', '#ffa94d'];
const colour = (i: number): string => COLOURS[i % COLOURS.length];
/** Places below the octopus, from where things rise. */
const BELOW: [number, number][] = [[24, 96], [44, 104], [62, 98], [82, 104], [98, 94], [34, 84], [72, 88], [90, 82], [52, 90]];
/** Places above the picture, from where things fall. */
const ABOVE: [number, number][] = [[-2, -42], [14, -50], [30, -40], [46, -52], [62, -42], [78, -50], [94, -40], [110, -52], [124, -42],
  [6, -64], [38, -68], [70, -64], [102, -68]];
/** As many shapes in the middle as there are directions to fly to. */
const middle = (count: number, draw: (i: number) => string): string[] => Array.from({ length: count }, (_, i) => draw(i));
/** A question mark around a point, as a line: the hook, and a dot below it. */
const QUESTION = (x: number, y: number, k: number): string => {
  const n = (value: number): number => Math.round(value * k * 100) / 100;
  return `M${x - n(4)} ${y - n(5)}q0 ${-n(5)} ${n(4)} ${-n(5)}t${n(4)} ${n(5)}q0 ${n(3)} ${-n(4)} ${n(5)}v${n(2)}${c(x, y + n(7), n(0.4))}`;
};
/** The ball lies at the heel of the blade, where the swing meets it. */
const BALL = `f #ffffff ${c(4, 103, 4.4)}`;

export const MOVES = {
  WIGGLE: move('Wackeln', 'wiggle', 500),
  HOP: move('Hüpfer', 'hop', 800),
  PIROUETTE: move('Pirouette', 'pirouette', 900),
  OLA: move('La Ola', 'ola', 1300),
  BUBBLES: move('Blubberblasen', 'hop', 1900, {
    kind: 'rise',
    shapes: shapes(...each(BELOW, (x, y, i) => `b1.4 #e7f5ffaa #4dabf7 ${c(x, y, 3 + (i % 3) * 1.6)}`)),
  }),
  LOVE: move('Herzli', 'swoon', 1900, {
    kind: 'rise',
    shapes: shapes(...each(BELOW, (x, y, i) => `f ${i % 2 ? '#ff8fab' : '#e64980'} ${heart(x, y, 4 + (i % 3))}`)),
  }),
  INK_CLOUD: move('Tintenwolke', 'hide', 1700, {
    kind: 'cloud',
    shapes: shapes(
      ...each([[38, 40], [80, 42], [60, 66], [30, 76], [92, 78], [60, 28], [60, 96]], (x, y, i) => `f ${i % 2 ? '#343a40' : '#212529'} ${c(x, y, 22 + (i % 3) * 4)}`),
    ),
  }),
  SOMERSAULT: move('Salto', 'somersault', 1000),
  DISCO_FEVER: move('Disco-Fieber', 'disco', 2400, {
    kind: 'burst',
    shapes: shapes(...middle(14, (i) => `f ${colour(i)} ${c(60, 48, 3.6 + (i % 2) * 1.6)}`)),
  }),

  // --- For the first draw: «Not great, not terrible» (E-256). The arms go up, the head tilts, and it does not know either
  SHRUG: move('Schulterzucken', 'shrug', 1700, {
    kind: 'cloud',
    shapes: shapes(...each([[13, 14], [108, 10], [96, -10]], (x, y, i) => `l${i === 2 ? 2.4 : 3.2} #f08c00 ${QUESTION(x, y, i === 2 ? 0.7 : 1)}`)),
  }),

  // --- For rare achievements -----------------------------------------------------------------------------------------
  GOAL_FIREWORK: move('Torfeuerwerk', 'cheer', 2000, {
    kind: 'burst',
    shapes: shapes(...middle(18, (i) => `f ${colour(i)} ${i % 3 === 0 ? sparkle(60, 48, 6) : rc(58, 44, 4, 8, 2)}`)),
  }),
  SLAPSHOT: move('Slapshot', 'shot', 1100, { kind: 'shot', shapes: shapes(BALL) }),
  HAT_TRICK: move('Dreierpack', 'shots', 1800, { kind: 'shot', shapes: shapes(BALL, BALL, BALL) }),
  DASH: move('Mip-Mip-Sprint', 'dash', 1000, {
    kind: 'cloud',
    shapes: shapes(`f #dee2e6 ${c(52, 106, 7)}`, `f #e9ecef ${c(66, 108, 9)}`, `f #dee2e6 ${c(80, 106, 6)}`),
  }),
  STAR_RAIN: move('Sternenregen', 'cheer', 2400, {
    kind: 'fall',
    shapes: shapes(...each(ABOVE, (x, y, i) => `f ${i % 3 ? '#ffd43b' : '#fff3bf'} ${star(x, y, 5 + (i % 3) * 1.5)}`)),
  }),
  ROCKET: move('Raketenstart', 'rocket', 1900, {
    kind: 'cloud',
    shapes: shapes(`f #ff922b ${c(60, 108, 9)}`, `f #ffd43b ${c(50, 110, 7)}`, `f #dee2e6 ${c(72, 110, 10)}`, `f #e9ecef ${c(40, 108, 8)}`,
      `f #dee2e6 ${c(84, 108, 7)}`),
  }),
  TICK_TOCK: move('Ticktack', 'ticktock', 2000),
  CONFETTI: move('Konfetti', 'cheer', 2600, {
    kind: 'fall',
    shapes: shapes(...each(ABOVE, (x, y, i) => `f ${colour(i)} ${i % 2 ? rc(x, y, 5, 8, 1) : el(x, y, 4, 2.4)}`),
      ...each(ABOVE.slice(0, 8), (x, y, i) => `f ${colour(i + 3)} ${rc(x + 8, y - 14, 4, 7, 1)}`)),
  }),

  // --- The top of the series ---------------------------------------------------------------------------------------
  SUPERNOVA: move('Supernova', 'nova', 2400, { kind: 'flash', shapes: shapes(`f #fff9db ${c(60, 48, 16)}`, `f #ffffff ${c(60, 48, 9)}`) }, {
    kind: 'burst',
    shapes: shapes(...middle(20, (i) => `f ${i % 2 ? '#fff3bf' : i % 4 ? '#b197fc' : '#ffd43b'} ${i % 2 ? sparkle(60, 48, 7) : star(60, 48, 5)}`)),
  }),
} satisfies Record<string, Art>;

/** What it does without a choice. */
export const BASE_MOVE = MOVES.WIGGLE.move!;
