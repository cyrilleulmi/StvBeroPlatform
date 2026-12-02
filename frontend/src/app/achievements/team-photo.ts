import type { TeamPhotoMember } from '../api/types';

/** A spot in the hall of the «Teamfoto» (ERR-80), in percent of its width and height: where a mascot stands. */
export interface Spot {
  x: number;
  y: number;
}

/** The floor of the hall: the mascots stand on it. Above it is the wall, below it room for the names. */
export const FLOOR = { left: 9, right: 91, top: 37, bottom: 90 };

/** What a row of the line-up needs: a mascot at its biggest (see depth), and its name below in pixels. */
const ROW = 1.12;
const NAME = 24;

/**
 * The names below the mascots: the first name; who shares hers with somebody in the team gets the first letter of
 * her last name as well.
 */
export function labels(members: TeamPhotoMember[]): Map<string, string> {
  const count = new Map<string, number>();
  for (const m of members) count.set(m.person.firstName, (count.get(m.person.firstName) ?? 0) + 1);
  return new Map(
    members.map((m) => {
      const letter = Array.from(m.person.lastName.trim())[0];
      const shared = (count.get(m.person.firstName) ?? 0) > 1 && letter;
      return [m.person.id, shared ? `${m.person.firstName} ${letter}.` : m.person.firstName];
    }),
  );
}

/** How many rows the line-up has. */
export function rowsFor(count: number, perRow: number): number {
  return Math.max(1, Math.ceil(count / Math.max(1, perRow)));
}

/**
 * Lined up for the photo: rows from the back to the front, the coaches at the back, at most `perRow` beside each
 * other. The rows are as even as they can be, a longer one in front, and every row stands in the middle.
 */
export function lineUp(members: TeamPhotoMember[], perRow: number): Map<string, Spot> {
  const order = [...members.filter((m) => m.role === 'COACH'), ...members.filter((m) => m.role !== 'COACH')];
  const rows = rowsFor(order.length, perRow);
  const base = Math.floor(order.length / rows);
  const longer = order.length % rows;
  const apart = (FLOOR.right - FLOOR.left) / Math.max(perRow, 2);
  const spots = new Map<string, Spot>();
  let next = 0;
  for (let row = 0; row < rows; row++) {
    const size = base + (row >= rows - longer ? 1 : 0);
    // One row stands in the front third; several spread from the back to the front
    const y = rows === 1 ? FLOOR.top + (FLOOR.bottom - FLOOR.top) * 0.72 : FLOOR.top + ((FLOOR.bottom - FLOOR.top) * (row + 0.5)) / rows;
    for (let i = 0; i < size; i++) {
      spots.set(order[next++].person.id, { x: round(50 + (i - (size - 1) / 2) * apart), y: round(y) });
    }
  }
  return spots;
}

/** How high the hall must be so that the rows of the line-up do not cover each other, in pixels. */
export function hallHeight(count: number, perRow: number, size: number, least: number): number {
  const rows = rowsFor(count, perRow);
  const floor = rows * (size * ROW + NAME);
  return Math.max(least, Math.round((floor * 100) / (FLOOR.bottom - FLOOR.top)));
}

/** A spot to stroll to: anywhere on the floor. `random` gives numbers from 0 to 1. */
export function stroll(random: () => number): Spot {
  return {
    x: round(FLOOR.left + random() * (FLOOR.right - FLOOR.left)),
    y: round(FLOOR.top + random() * (FLOOR.bottom - FLOOR.top)),
  };
}

/** How long the way takes at this pace (percent of the hall per second), in milliseconds; never a jump. */
export function walkTime(from: Spot, to: Spot, pace: number): number {
  return Math.max(600, Math.round((Math.hypot(to.x - from.x, to.y - from.y) / pace) * 1000));
}

/** Who stands further down in the picture is in front, and a little bigger. */
export function depth(spot: Spot): { z: number; scale: number } {
  const share = Math.min(1, Math.max(0, (spot.y - FLOOR.top) / (FLOOR.bottom - FLOOR.top)));
  return { z: Math.round(spot.y * 10), scale: Math.round((0.84 + share * 0.26) * 100) / 100 };
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}
