import type { AchievementId } from '../api/types';
import { Art, Board, c, el, rc, Shape, shapes, sparkle, star } from './mascot-art';

/**
 * The shelf of trophies (ERR-64, ERR-65): its boards, what decorates it, and the trophies that stand on it. Every
 * drawing is on a canvas 48 wide and 64 high and stands on the lower edge.
 */

function board(name: string, wood: string, shade: string): Art {
  // The picture of a board: a piece of it on its brackets
  const picture = shapes(`f ${shade} M9 44l5 12h3V44zM39 44l-5 12h-3V44z`, `o ${wood} ${rc(3, 36, 42, 9, 2.5)}`);
  return { name, board: { wood, shade } satisfies Board, shapes: picture };
}

export const BOARDS = {
  OAK: board('Eiche', '#d9a05b', '#a8703a'),
  WALNUT: board('Nussbaum', '#7a4a2a', '#4f2e18'),
  WHITE_BOARD: board('Weiss lackiert', '#f8f9fa', '#ced4da'),
  ROSE_BOARD: board('Rosa', '#ffc9de', '#f783ac'),
  GLASS_BOARD: board('Glas', '#d0ebffcc', '#74c0fc'),
  GOLD_BOARD: board('Goldbrett', '#ffd43b', '#f08c00'),
} satisfies Record<string, Art>;

function deco(name: string, ...lines: string[]): Art {
  return { name, shapes: shapes(...lines) };
}

/** A flower pot seen from the side. */
const pot = (colour: string, rim: string): string[] => [`o ${colour} M14 46h20l-3 18H17z`, `o ${rim} ${rc(12, 41, 24, 6, 2)}`];

export const DECOS = {
  PLANT: deco('Zimmerpflanze', 'o #2f9e44 M24 42C14 36 9 24 13 13c9 6 12 17 11 29z', 'o #51cf66 M24 42c10-6 15-18 11-29-9 6-12 17-11 29z',
    'o #37b24d M24 42C20 30 21 15 24 6c5 11 4 25 0 36z', ...pot('#c0563a', '#a8452b')),
  CACTUS: deco('Kaktus', 'l5 #2f9e44 M18 33h-6v-9M30 29h6v-10', 'o #40c057 M18 42V17a6 6 0 0 1 12 0v25z',
    'l1.2 #d8f5a2 M22 20v18M26 20v18 | op=0.8', `o #ff8fab ${c(24, 10, 3.6)}`, ...pot('#ffd43b', '#f08c00')),
  FLOWER_POT: deco('Blumentopf', 'l2.5 #2f9e44 M24 42V22M24 42q-6-8-8-16M24 42q6-8 9-14', `o #ff6b6b ${c(24, 17, 6)}`,
    `f #ffd43b ${c(24, 17, 2.2)}`, `o #ffd43b ${c(15, 23, 5)}`, `f #ff922b ${c(15, 23, 1.8)}`, `o #b197fc ${c(34, 25, 5)}`,
    `f #ffffff ${c(34, 25, 1.8)}`, ...pot('#74c0fc', '#1c7ed6')),
  BOOKS: deco('Bücherstapel', `o #1c7ed6 ${rc(7, 53, 34, 11, 1.5)}`, `o #e03131 ${rc(10, 42, 29, 11, 1.5)}`,
    `o #2f9e44 ${rc(8, 31, 31, 11, 1.5)}`, 'l1.5 #ffffff M12 58.5h10M15 47.5h8M13 36.5h9 | op=0.8', `o #ffd43b ${rc(27, 22, 9, 9, 1.5)}`),
  RUBBER_DUCK: deco('Gummiente', `o #ffd43b ${el(21, 52, 16, 11.5)}`, `o #ffd43b ${c(31, 35, 9.5)}`, 'o #ff922b M39 34l8 3-8 4z',
    `f #3b1a12 ${c(33, 33, 1.7)}`, 'l2 #f08c00 M12 50q6 6 13 1'),
  TEAM_PHOTO: deco('Teamfoto', `o #a0522d ${rc(6, 28, 36, 36, 2.5)}`, `f #a5d8ff ${rc(10, 32, 28, 28)}`,
    `f #ff7a59 ${c(17, 45, 4)}`, `f #63d9b0 ${c(24, 42, 4)}`, `f #b79cff ${c(31, 45, 4)}`,
    'f #495057 M11 60q6-12 12 0zM18 60q6-13 12 0zM25 60q6-12 12 0z'),
  MATCH_BALL: deco('Matchball', 'o #343a40 M14 57h20l3 7H11z', `o #ffffff ${c(24, 42, 15)}`, `f #adb5bd ${c(18, 37, 2.6)}`,
    `f #adb5bd ${c(27, 34, 2.6)}`, `f #adb5bd ${c(31, 43, 2.6)}`, `f #adb5bd ${c(22, 46, 2.6)}`, `f #adb5bd ${c(15, 45, 1.8)}`),
  LAVA_LAMP: deco('Lavalampe', 'o #b197fc M17 54L20 17h8l3 37z', `f #ff6b9d ${c(24, 44, 4.5)} | fx=glow`, `f #ff6b9d ${c(23, 32, 3)} | fx=glow`,
    `f #ff6b9d ${c(25, 23, 2)}`, 'o #495057 M19 17l2-9h6l2 9z', 'o #495057 M15 54h18l3 10H12z'),
  BONSAI: deco('Bonsai', 'l5 #8d4a25 M24 54q-3-10 4-17', `o #2f9e44 ${el(17, 31, 11, 7)}`, `o #37b24d ${el(32, 24, 10, 7)}`,
    `o #2f9e44 ${el(27, 39, 8, 5)}`, 'o #5c7cfa M9 54h30l-3 10H12z'),
  SNOW_GLOBE: deco('Schneekugel', `b2.5 #d0ebff99 #74c0fc ${c(24, 37, 17)}`, 'f #2f9e44 M24 25l8 16H16z', `f #a0522d ${rc(22.5, 41, 3, 5)}`,
    `f #ffffff ${c(14, 33, 1.5)}`, `f #ffffff ${c(33, 29, 1.5)}`, `f #ffffff ${c(35, 42, 1.5)}`, `f #ffffff ${c(17, 45, 1.5)}`,
    'l2.5 #ffffff M12 30q3-8 10-10 | op=0.8', 'o #a0522d M11 54h26l3 10H8z'),
  GNOME: deco('Gartenzwerg', 'o #1c7ed6 M13 48h22l2 16H11z', `o #ffd9b3 ${c(24, 36, 8.5)}`, 'o #ffffff M15 38q9 24 18 0-9 6-18 0z',
    `f #ff8fab ${c(24, 38, 2.6)}`, 'o #e03131 M24 5l11 27H13z'),
} satisfies Record<string, Art>;

/** The foot every trophy stands on. */
const FOOT = [`o #8d4a25 ${rc(11, 51, 26, 13, 2)}`, `f #ffd43b ${rc(18, 55, 12, 4, 1)}`];
const STEM = `f #f08c00 ${rc(22, 34, 4, 17)}`;

/**
 * What stands on the shelf for each thing that wanders (ERR-64). A trophy without a drawing of its own gets the plain
 * cup (`trophyOf`), so that a new challenge trophy shows on the shelf from the day it is in the catalogue (ERR-72).
 */
export const TROPHIES: Partial<Record<AchievementId, Shape[]>> = {
  // «Torfabrik»: a cup with a floorball in it
  TOP_SCORER: shapes(STEM, 'l2.5 #f08c00 M12 15q-7 0-7 6t9 6M36 15q7 0 7 6t-9 6', `o #ffffff ${c(24, 11, 6)}`,
    `f #adb5bd ${c(22, 9, 1.3)}`, `f #adb5bd ${c(26.5, 10, 1.3)}`, 'o #ffd43b M12 12h24v10a12 12 0 0 1-24 0z', ...FOOT),
  // «Schützenkönigin / Schützenkönig»: a target with the arrow in the middle
  GOAL_RECORD: shapes(STEM, `o #ffffff ${c(24, 22, 15)}`, `l4 #e03131 ${c(24, 22, 9.5)}`, `f #e03131 ${c(24, 22, 3.5)}`,
    'l2.5 #3b1a12 M24 22L40 6', 'l2 #2f9e44 M40 6l-1 6M40 6l-6 1', ...FOOT),
  // «Zuckerpass»: a sweet
  ASSISTS: shapes(STEM, 'o #ff8fab M14 22L4 13v18zM34 22l10-9v18z', `o #ff8fab ${el(24, 22, 12, 10)}`,
    'l2.2 #ffffff M18 22q6-7 12 0M18 26q6-7 12 0', ...FOOT),
  // The MVP: a star
  MVP: shapes(STEM, `o #ffd43b ${star(24, 21, 17)}`, `f #fff7cf ${star(24, 21, 7)} | fx=glow`, `f #ffffff ${sparkle(40, 8, 4)} | fx=glow`,
    ...FOOT),
  // «Strafbank-Stammgast»: a block of ice
  PENALTY_HOLDER: shapes(`f #868e96 ${rc(22, 34, 4, 17)}`, `o #a8e4ff ${rc(11, 8, 26, 26, 5)}`, 'l2 #ffffff M17 15l6 6M30 13l-9 16 | op=0.8',
    ...FOOT),
};

/** A plain golden cup with a star: for a trophy that has no drawing of its own yet. */
export const CUP: Shape[] = shapes(STEM, 'l2.5 #f08c00 M12 13q-7 0-7 6t9 6M36 13q7 0 7 6t-9 6', 'o #ffd43b M12 8h24v12a12 12 0 0 1-24 0z',
  `f #ffffff ${star(24, 18, 5)}`, 'l1.5 #fff7cf M16 12v8 | op=0.8', ...FOOT);

/** The drawing of a trophy: its own, or the plain cup. */
export function trophyOf(id: AchievementId): Shape[] {
  return TROPHIES[id] ?? CUP;
}
