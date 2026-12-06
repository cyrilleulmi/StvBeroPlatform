import type { AchievementId } from '../api/types';
import { Art, Board, c, el, heart, rc, Shape, shapes, sparkle, star } from './mascot-art';

/**
 * The shelf of trophies (ERR-64, ERR-65): its looks, what the dear ones bring to stand at its ends, and the trophies
 * that stand on it. Every drawing is on a canvas 48 wide and 64 high and stands on the lower edge. Most of them move
 * a little (`fx`): a plant nods, snow falls in the globe, a trophy that is held glints.
 */

/** Shapes that move as one: the same way around the same point. */
function together(fx: string, at: string, ...lines: string[]): string[] {
  return lines.map((line) => `${line} | fx=${fx} | at=${at}`);
}

/** What a look of the shelf brings: something that stands at each end of the shelf and moves (ERR-65, E-242). */
type Ends = [left: string[], right: string[]];

/** An ornament small on the picture of its board: it stands still there, the shelf itself shows it alive. */
function small(lines: string[], x: number): Shape[] {
  return shapes(...lines).map((s) => ({ ...s, fx: undefined, wait: undefined, at: undefined, t: `translate(${x} 2) scale(0.44)` }));
}

/** The picture of a look: a piece of the board on its brackets, with what makes this wood this wood and what it brings. */
function board(name: string, wood: string, shade: string, more: { shine?: boolean; lines?: string[]; ends?: Ends } = {}): Art {
  const picture = shapes(`f ${shade} M8 41l6 15h4V41zM40 41l-6 15h-4V41z`, `o ${wood} ${rc(2, 30, 44, 11, 3)}`, ...(more.lines ?? []));
  const ends = more.ends ? { left: shapes(...more.ends[0]), right: shapes(...more.ends[1]) } : {};
  const brought = more.ends ? [...small(more.ends[0], 3), ...small(more.ends[1], 24)] : [];
  return { name, board: { wood, shade, shine: more.shine, ...ends } satisfies Board, shapes: [...brought, ...picture] };
}

/** The grain of a wood: a few lines along the board. */
const grain = (colour: string): string => `l1 ${colour} M7 34h13M25 34.5h8M12 37.5h17M34 37h7 | op=0.55`;

/** A flower pot seen from the side. */
const pot = (colour: string, rim: string): string[] => [`o ${colour} M14 46h20l-3 18H17z`, `o ${rim} ${rc(12, 41, 24, 6, 2)}`];

// --- What the dear looks bring: each on the canvas of a trophy, standing on its lower edge ------------------------

/** A plant whose leaves nod. */
const PLANT = ['o #2f9e44 M24 42C14 36 9 24 13 13c9 6 12 17 11 29z | fx=nod | at=24px 42px',
  'o #51cf66 M24 42c10-6 15-18 11-29-9 6-12 17-11 29z | fx=nod | at=24px 42px | wait=-1.4',
  'o #37b24d M24 42C20 30 21 15 24 6c5 11 4 25 0 36z | fx=nod | at=24px 42px | wait=-0.7', ...pot('#c0563a', '#a8452b')];

/** A bonsai that sways in its bowl. */
const BONSAI = [...together('nod', '24px 54px', 'l5 #8d4a25 M24 54q-3-10 4-17', `o #2f9e44 ${el(17, 31, 11, 7)}`,
  `o #37b24d ${el(32, 24, 10, 7)}`, `o #2f9e44 ${el(27, 39, 8, 5)}`), 'o #5c7cfa M9 54h30l-3 10H12z'];

/** Snow in the globe: flakes that fall one after the other. */
const SNOW = [[14, 28], [20, 24], [29, 23], [34, 29], [17, 35], [31, 34]].map(
  ([x, y], i) => `f #ffffff ${c(x, y, 1.4)} | fx=fall | wait=${-(i * 0.55).toFixed(2)}`,
);
const SNOW_GLOBE = [`b2.5 #d0ebff99 #74c0fc ${c(24, 37, 17)}`, 'f #2f9e44 M24 25l8 16H16z', `f #a0522d ${rc(22.5, 41, 3, 5)}`,
  'f #ffffff M11 50q13-5 26 0-13 5-26 0z | op=0.9', ...SNOW, 'l2.5 #ffffff M12 30q3-8 10-10 | op=0.8', 'o #a0522d M11 54h26l3 10H8z'];

/** A match ball on its stand: it turns, its openings wander round. */
const MATCH_BALL = ['o #343a40 M14 57h20l3 7H11z', `o #ffffff ${c(24, 42, 15)}`,
  ...together('turn', '24px 42px', `f #adb5bd ${c(18, 37, 2.6)}`, `f #adb5bd ${c(27, 34, 2.6)}`, `f #adb5bd ${c(31, 43, 2.6)}`,
    `f #adb5bd ${c(22, 46, 2.6)}`, `f #adb5bd ${c(15, 45, 1.8)}`),
  'l1.6 #ffffff M14 34q3-6 9-7 | op=0.9'];

/** A lava lamp: two drops that rise and sink, one that stays up and glows. `wait` sets one lamp off from the other. */
const lavaLamp = (glass: string, lava: string, wait: number): string[] => [`o ${glass} M17 54L20 17h8l3 37z`,
  `f ${lava} ${c(24, 47, 4.5)} | fx=float | wait=${wait}`, `f ${lava} ${c(23.5, 34, 3)} | fx=float | wait=${wait - 2.6}`,
  `f ${lava} ${c(24.5, 22, 2)} | fx=glow | wait=${wait}`, 'l1.4 #ffffff M21.4 22l-1.4 22 | op=0.45', 'o #343a40 M19 17l2-9h6l2 9z',
  'o #343a40 M15 54h18l3 10H12z'];

/** A golden vase from which sparks rise, one after the other. */
const vase = (wait: number): string[] => [`f #fff3bf ${sparkle(24, 30, 4.4)} | fx=rise | wait=${wait}`,
  `f #ffd43b ${sparkle(19, 26, 3)} | fx=rise | wait=${wait - 0.9}`, `f #ffffff ${sparkle(29, 24, 2.6)} | fx=rise | wait=${wait - 1.8}`,
  'o #ffd43b M15 64q-7-13 3-22h12q10 9 3 22z', `o #fcc419 ${rc(15, 37, 18, 6, 2.5)}`, 'l1.6 #fff7cf M17 48q-2 6 0 11 | op=0.85',
  `f #f08c00 ${rc(18, 50, 12, 2.4, 1)}`];

export const BOARDS = {
  OAK: board('Eiche', '#d9a05b', '#a8703a', { lines: [grain('#a8703a')] }),
  WALNUT: board('Nussbaum', '#7a4a2a', '#4f2e18', { lines: [grain('#4f2e18')] }),
  WHITE_BOARD: board('Weiss lackiert', '#f8f9fa', '#ced4da', { lines: ['l1.4 #ffffff M7 33.5h20 | op=0.9'] }),
  ROSE_BOARD: board('Rosa', '#ffc9de', '#f783ac', { lines: ['l1.4 #ffffff M7 33.5h16 | op=0.8', `f #f783ac ${c(36, 35.5, 1.6)}${c(41, 35.5, 1.6)}`] }),
  // Green wood with a plant and a bonsai whose leaves nod
  JUNGLE_BOARD: board('Dschungel', '#74a84a', '#3f6b24', {
    lines: [grain('#3f6b24'), 'o #51cf66 M40 31c-5-1-8 2-8 6 5 1 8-2 8-6z'],
    ends: [PLANT, BONSAI],
  }),
  // Glass with a snow globe in which snow falls and a match ball that turns
  GLASS_BOARD: board('Glas', '#d0ebffcc', '#74c0fc', {
    shine: true,
    lines: ['l1.6 #ffffff M7 33.5h12M23 33.5h4 | op=0.95 | fx=glow', `f #74c0fc ${sparkle(40, 36, 2.6)} | fx=glow | wait=-0.9`],
    ends: [SNOW_GLOBE, MATCH_BALL],
  }),
  // The lounge of the seventies: violet, with two lava lamps whose lava rises and sinks
  LAVA_BOARD: board('Lava-Lounge', '#7048e8', '#40249c', {
    shine: true,
    lines: ['l1.4 #b197fc M7 33.5h18 | op=0.9', `f #ff6b9d ${c(34, 35.5, 1.7)} | fx=glow`, `f #ffa94d ${c(40, 35.5, 1.7)} | fx=glow | wait=-1.1`],
    ends: [lavaLamp('#b197fc', '#ff6b9d', 0), lavaLamp('#ffd8a8', '#ff922b', -1.7)],
  }),
  // Gold, with two vases from which sparks rise
  GOLD_BOARD: board('Goldbrett', '#ffd43b', '#f08c00', {
    shine: true,
    lines: ['l1.4 #fff7cf M7 33.5h18 | op=0.9', `f #fcc419 ${sparkle(39, 36, 2.6)} | fx=glow`],
    ends: [vase(0), vase(-1.3)],
  }),
} satisfies Record<string, Art>;

/** The foot every trophy stands on. */
const FOOT = [`o #8d4a25 ${rc(11, 51, 26, 13, 2)}`, `f #ffd43b ${rc(18, 55, 12, 4, 1)}`];
const STEM = `f #f08c00 ${rc(22, 34, 4, 17)}`;

/**
 * What stands on the shelf for each thing that wanders (ERR-64). A trophy without a drawing of its own gets the plain
 * cup (`trophyOf`), so that a new challenge trophy shows on the shelf from the day it is in the catalogue (ERR-72).
 * A trophy moves only while it is held (shelf.ts): a memory of one stands still.
 */
export const TROPHIES: Partial<Record<AchievementId, Shape[]>> = {
  // «Torfabrik»: a cup with a floorball that hops in it
  TOP_SCORER: shapes(STEM, 'l2.5 #f08c00 M12 15q-7 0-7 6t9 6M36 15q7 0 7 6t-9 6', `o #ffffff ${c(24, 11, 6)} | fx=bob`,
    `f #adb5bd ${c(22, 9, 1.3)} | fx=bob`, `f #adb5bd ${c(26.5, 10, 1.3)} | fx=bob`, 'o #ffd43b M12 12h24v10a12 12 0 0 1-24 0z',
    'l1.5 #fff7cf M16 15v6 | op=0.8', `f #ffffff ${sparkle(40, 7, 3.2)} | fx=glow`, ...FOOT),
  // «Schützenkönigin / Schützenkönig»: a target with the arrow in the middle, still quivering
  GOAL_RECORD: shapes(STEM, `o #ffffff ${c(24, 22, 15)}`, `l4 #e03131 ${c(24, 22, 9.5)}`, `f #e03131 ${c(24, 22, 3.5)}`,
    ...together('nod', '24px 22px', 'l2.5 #3b1a12 M24 22L40 6', 'l2 #2f9e44 M40 6l-1 6M40 6l-6 1'), ...FOOT),
  // «Zuckerpass»: a sweet
  ASSISTS: shapes(STEM, ...together('nod', '24px 22px', 'o #ff8fab M14 22L4 13v18zM34 22l10-9v18z', `o #ff8fab ${el(24, 22, 12, 10)}`,
    'l2.2 #ffffff M18 22q6-7 12 0M18 26q6-7 12 0'), `f #ffffff ${sparkle(41, 8, 3)} | fx=glow`, ...FOOT),
  // The MVP: a star
  MVP: shapes(STEM, `o #ffd43b ${star(24, 21, 17)}`, `f #fff7cf ${star(24, 21, 7)} | fx=glow`, `f #ffffff ${sparkle(40, 8, 4)} | fx=glow`,
    `f #ffffff ${sparkle(8, 31, 2.8)} | fx=glow | wait=-0.9`, ...FOOT),
  // «Strafbank-Stammgast»: a block of ice that drips
  PENALTY_HOLDER: shapes(`f #868e96 ${rc(22, 34, 4, 17)}`, 'f #a8e4ff M30 35q2.2 3.2 0 4.4q-2.2-1.2 0-4.4z | fx=fall',
    `o #a8e4ff ${rc(11, 8, 26, 26, 5)}`, 'l2 #ffffff M17 15l6 6M30 13l-9 16 | op=0.8', ...FOOT),
  // The tokens of the team (ERR-46): what the token stands for, on the foot of a trophy
  // «Maschine»: a cog that turns
  TOKEN_ENGINE: shapes(STEM, `o #adb5bd ${star(24, 21, 16, 9, 0.72)} | fx=turn | at=24px 21px`, `o #dee2e6 ${c(24, 21, 9)}`,
    `f #495057 ${c(24, 21, 3.6)}`, 'l1.4 #ffffff M18 16q3-3 7-3 | op=0.8', ...FOOT),
  // «Level-up»: the mushroom that gives a life
  TOKEN_LEVEL_UP: shapes(STEM, ...together('bob', '24px 30px', `o #fff3bf ${rc(16, 20, 16, 15, 5)}`, 'o #2f9e44 M7 23a17 15 0 0 1 34 0z',
    `f #ffffff ${c(24, 13, 4)}${c(13, 19, 2.6)}${c(35, 19, 2.6)}`, `f #3b1a12 ${el(21, 27, 1.1, 2)}${el(27, 27, 1.1, 2)}`),
    `f #ffffff ${sparkle(41, 6, 3)} | fx=glow`, ...FOOT),
  // «Laserpass»: a ball on a beam of light
  TOKEN_PASS: shapes(STEM, 'l5 #ff6b6b M5 33L43 7 | op=0.45 | fx=glow', 'l1.8 #ff2e2e M5 33L43 7', `o #ffffff ${c(29, 16.5, 8)}`,
    `f #adb5bd ${c(26, 14, 1.5)}${c(31.5, 13, 1.5)}${c(32.5, 18.5, 1.5)}${c(27.5, 20, 1.5)}`, `f #ffffff ${sparkle(41, 9, 3)} | fx=glow`, ...FOOT),
  // «Betonwand»: a wall nothing gets through
  TOKEN_WALL: shapes(STEM, `o #ced4da ${rc(7, 7, 34, 28, 2)}`,
    'l1.6 #868e96 M7 16.3h34M7 25.6h34M18.3 7v9.3M29.7 7v9.3M12.6 16.3v9.3M24 16.3v9.3M35.4 16.3v9.3M18.3 25.6V35M29.7 25.6V35',
    'l1.4 #ffffff M10 10.4h5 | op=0.8', `f #ffffff ${sparkle(41, 6, 3)} | fx=glow`, ...FOOT),
  // «Krakenarm»: an arm of an octopus with the ball in its curl
  TOKEN_ARMS: shapes(STEM, ...together('nod', '24px 36px', 'l10 #3b1a12 M24 37C10 32 8 14 21 9c9-3 16 5 12 12', 'l6.6 #ff7a59 M24 37C10 32 8 14 21 9c9-3 16 5 12 12',
    `f #ffd0c2 ${c(14.5, 27, 1.5)}${c(13.4, 20.5, 1.4)}${c(17, 14, 1.3)}`, `o #ffffff ${c(24.5, 19, 5.6)}`, `f #adb5bd ${c(23, 17.5, 1.1)}${c(26.5, 19, 1.1)}${c(23.5, 21.3, 1.1)}`), ...FOOT),
  // «Stimmungskanone»: a megaphone in a rain of confetti
  TOKEN_MOOD: shapes(STEM, 'l3 #3b1a12 M17 27v8', 'o #e03131 M9 15l20-9v30l-20-9z', `o #ffffff ${rc(28, 4, 5.5, 34, 2.4)}`,
    'l2 #ffd43b M38 14q4 7 0 14 | fx=glow', `f #4dabf7 ${rc(37, 3, 3.4, 3.4, 0.7)} | fx=fall`, `f #69db7c ${rc(5, 5, 3.4, 2.4, 0.6)} | fx=fall | wait=-0.7`,
    `f #ff8fab ${c(43, 22, 1.6)} | fx=fall | wait=-1.2`, `f #b197fc ${c(14, 3, 1.6)} | fx=fall | wait=-0.4`, `f #ffd43b ${c(3, 26, 1.5)}`, ...FOOT),
  // «Kampfsau»: two crossed blades, a spark where they meet
  TOKEN_FIGHT: shapes(STEM, 'l6 #3b1a12 M8 5L36 33M40 5L12 33', 'l3.2 #dee2e6 M8 5L36 33M40 5L12 33', 'l6.4 #3b1a12 M27 34l10-10M21 34L11 24',
    'l3.6 #f08c00 M27 34l10-10M21 34L11 24', `f #ffd43b ${sparkle(24, 19, 6)} | fx=glow`, ...FOOT),
  // «Schlitzohr»: a fox that winks
  TOKEN_TRICK: shapes(STEM, 'o #ff922b M8 4l10 9h12l10-9 1 16-5 5-12 13-12-13-5-5z', 'f #ffffff M11.5 25.5l5-1.5 7.5 7.5 7.5-7.5 5 1.5L24 37z',
    'f #3b1a12 M10.5 8l5 4.6-4.6 1.4zM37.5 8l-5 4.6 4.6 1.4z | op=0.55', `f #3b1a12 ${c(18, 20.5, 1.8)}`, 'l1.8 #3b1a12 M27 21q3-2.6 5.6 0',
    `f #ffd43b ${sparkle(41, 7, 3)} | fx=glow`,
    `f #3b1a12 ${c(24, 36, 2)}`, ...FOOT),
  // «Sportsgeist»: a torch as the one carried to the games, its flame a heart
  TOKEN_FAIR: shapes('o #f08c00 M20 26h8l-1.8 25h-4.4z', 'l1.2 #fff7cf M22.6 30l0.7 18 | op=0.7',
    ...together('sway', '24px 21px', `o #e03131 ${heart(24, 10.6, 11)}`, `f #ffa94d ${heart(24, 12.8, 6.6)}`, `f #fff3bf ${heart(24, 14.6, 3)}`),
    'o #ffd43b M11 19h26l-4.5 8.5h-17z', 'l1.4 #fff7cf M15.5 22h9 | op=0.85', `o #f08c00 ${rc(18.5, 33, 11, 3.4, 1.4)}`,
    `f #ffd43b ${c(11, 9, 1.3)} | fx=rise`, `f #ff8787 ${c(38, 12, 1.2)} | fx=rise | wait=-1.2`, `f #ffd43b ${c(33, 3.5, 1)} | fx=rise | wait=-2`, ...FOOT),
};

/** A plain golden cup with a star: for a trophy that has no drawing of its own yet. */
export const CUP: Shape[] = shapes(STEM, 'l2.5 #f08c00 M12 13q-7 0-7 6t9 6M36 13q7 0 7 6t-9 6', 'o #ffd43b M12 8h24v12a12 12 0 0 1-24 0z',
  `f #ffffff ${star(24, 18, 5)}`, 'l1.5 #fff7cf M16 12v8 | op=0.8', `f #ffffff ${sparkle(40, 5, 3.2)} | fx=glow`, ...FOOT);

/** The drawing of a trophy: its own, or the plain cup. */
export function trophyOf(id: AchievementId): Shape[] {
  return TROPHIES[id] ?? CUP;
}
