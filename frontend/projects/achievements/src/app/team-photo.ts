import type { TeamPhotoMember } from '@stv/api/types';

/** A spot on the field of the «Teamfoto» (ERR-80), in percent of its width and height: where a mascot stands. */
export interface Spot {
  x: number;
  y: number;
}

/** A goal stands at each end of the field. */
export type Side = 'left' | 'right';

/** Where the mascots stand and run: the field inside its boards. A spot is where the feet are. */
export const FLOOR = { left: 7, right: 93, top: 17, bottom: 89 };

/**
 * The field, in percent of its width and height: the boards, the goal areas with the smaller areas of the goalies,
 * the goals (where the near post stands, and the middle of the mouth a shot flies to) and the face-off marks.
 */
export const FIELD = {
  boards: { left: 2.5, right: 97.5, top: 7, bottom: 95 },
  area: { depth: 14, top: 31, bottom: 75, inset: 6 },
  keeper: { depth: 6, top: 44, bottom: 62, inset: 7.5 },
  goals: { left: { x: 11.5, y: 58 }, right: { x: 88.5, y: 58 } } satisfies Record<Side, Spot>,
  mouth: { left: { x: 9, y: 55 }, right: { x: 91, y: 55 } } satisfies Record<Side, Spot>,
  marks: [
    { x: 13, y: 17 },
    { x: 50, y: 17 },
    { x: 87, y: 17 },
    { x: 13, y: 87 },
    { x: 50, y: 87 },
    { x: 87, y: 87 },
  ] satisfies Spot[],
  centre: { x: 50, y: 52 } satisfies Spot,
};

/** What a row of the line-up needs: a mascot at its biggest (see depth), and its name below in pixels. */
const ROW = 1.12;
const NAME = 24;
/** The name of a group stands above its first row; between two groups and at the edges is a little room. */
const HEAD = 22;
const GAP = 6;
const EDGE = { top: 8, bottom: 14 };
/** Groups that share a row stand this many places apart. */
const BETWEEN = 0.6;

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

/** A group of the line-up: the coaches, a line, the goalies, or who has no line. */
export interface Section {
  key: string;
  kind: 'COACHES' | 'LINE' | 'GOALIES' | 'NONE';
  /** What stands on the floor above it; empty when it needs no name. */
  name: string;
  members: TeamPhotoMember[];
}

/**
 * The groups of the line-up from the back to the front: the coaches, every line in its order, the goalies, and who
 * has no line. A group nobody is in is left out. A team without any line has nobody «without a line»: its players
 * stand together without a name.
 */
export function sections(members: TeamPhotoMember[], names: { coaches: string; none: string }): Section[] {
  const coaches = members.filter((m) => m.role === 'COACH');
  const players = members.filter((m) => m.role !== 'COACH');
  const groups = new Map<string, Section & { order: number }>();
  for (const m of players) {
    const g = m.group;
    if (!g) continue;
    const section = groups.get(g.id) ?? {
      key: g.id,
      kind: g.type === 'GOALIES' ? 'GOALIES' : 'LINE',
      name: g.name,
      members: [],
      order: g.type === 'GOALIES' ? Number.MAX_SAFE_INTEGER : (g.sortOrder ?? Number.MAX_SAFE_INTEGER - 1),
    };
    section.members.push(m);
    groups.set(g.id, section);
  }
  const sorted = [...groups.values()]
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'de'))
    .map(({ key, kind, name, members: of }): Section => ({ key, kind, name, members: of }));
  const none = players.filter((m) => !m.group);
  return [
    ...(coaches.length > 0 ? [{ key: 'COACHES', kind: 'COACHES', name: names.coaches, members: coaches } satisfies Section] : []),
    ...sorted,
    ...(none.length > 0 ? [{ key: 'NONE', kind: 'NONE', name: sorted.length > 0 ? names.none : '', members: none } satisfies Section] : []),
  ];
}

/** How many rows a group has. */
export function rowsFor(count: number, perRow: number): number {
  return Math.max(1, Math.ceil(count / Math.max(1, perRow)));
}

/** The name of a group on the floor: where it begins, in percent, and how wide its group stands. */
export interface Band {
  key: string;
  kind: Section['kind'];
  name: string;
  x: number;
  y: number;
  width: number;
}

/** The line-up: where everybody stands, the names of the groups, and how high the field must be, in pixels. */
export interface LineUp {
  spots: Map<string, Spot>;
  bands: Band[];
  height: number;
}

/** What the line-up is laid out for. */
export interface Room {
  /** At most this many beside each other. */
  perRow: number;
  /** The size of a mascot, in pixels. */
  size: number;
  /** The field is never lower than this, in pixels. */
  least: number;
  /** Groups of one row that fit beside each other share a row (a wide screen). The coaches keep theirs. */
  share: boolean;
}

/**
 * Lined up for the photo, group by group from the back to the front (see `sections`). A group stands in rows as
 * even as they can be, a longer one in front, at most `perRow` beside each other, and in the middle of the field.
 * The field grows with the rows: they never cover each other.
 */
export function lineUp(groups: Section[], room: Room): LineUp {
  const perRow = Math.max(1, room.perRow);
  const apart = (FLOOR.right - FLOOR.left) / Math.max(perRow, 2);
  const row = room.size * ROW + NAME;
  // Tiers from the back to the front: one group, or several that share a row
  const tiers: { group: Section; rows: TeamPhotoMember[][]; width: number }[][] = [];
  for (const group of groups) {
    const rows = split(group.members, perRow);
    const block = { group, rows, width: Math.max(...rows.map((r) => r.length), 1) };
    const last = tiers.at(-1);
    const taken = last ? last.reduce((sum, b) => sum + b.width + BETWEEN, 0) : 0;
    const fits =
      room.share &&
      !!last &&
      rows.length === 1 &&
      group.kind !== 'COACHES' &&
      last.every((b) => b.rows.length === 1 && b.group.kind !== 'COACHES') &&
      taken + block.width <= perRow;
    if (fits) last.push(block);
    else tiers.push([block]);
  }
  const heights = tiers.map((tier) => HEAD + Math.max(...tier.map((b) => b.rows.length)) * row);
  const needed = EDGE.top + EDGE.bottom + heights.reduce((sum, h) => sum + h, 0) + GAP * Math.max(0, tiers.length - 1);
  const height = Math.max(room.least, Math.ceil(needed));
  // A field higher than the rows need: the room goes between the groups and to the edges
  const spare = (height - needed) / (tiers.length + 1);
  const spots = new Map<string, Spot>();
  const bands: Band[] = [];
  let top = EDGE.top + spare;
  tiers.forEach((tier, t) => {
    const places = tier.reduce((sum, b) => sum + b.width, 0) + BETWEEN * (tier.length - 1);
    let left = 50 - (places * apart) / 2;
    for (const block of tier) {
      const width = block.width * apart;
      if (block.group.name) {
        bands.push({ key: block.group.key, kind: block.group.kind, name: block.group.name, x: round(left), y: round((top / height) * 100), width: round(width) });
      }
      block.rows.forEach((members, r) => {
        const y = top + HEAD + (r + 1) * room.size * ROW + r * NAME;
        members.forEach((m, i) => {
          spots.set(m.person.id, { x: round(left + width / 2 + (i - (members.length - 1) / 2) * apart), y: round((y / height) * 100) });
        });
      });
      left += width + BETWEEN * apart;
    }
    top += heights[t] + GAP + spare;
  });
  return { spots, bands, height };
}

/** Rows as even as they can be, a longer one in front. */
function split<T>(members: T[], perRow: number): T[][] {
  const rows = rowsFor(members.length, perRow);
  const base = Math.floor(members.length / rows);
  const longer = members.length % rows;
  const out: T[][] = [];
  let next = 0;
  for (let r = 0; r < rows; r++) {
    const size = base + (r >= rows - longer ? 1 : 0);
    out.push(members.slice(next, next + size));
    next += size;
  }
  return out;
}

/** A spot to go to: anywhere on the field, but not in a goal. `random` gives numbers from 0 to 1. */
export function stroll(random: () => number): Spot {
  const spot = {
    x: round(FLOOR.left + random() * (FLOOR.right - FLOOR.left)),
    y: round(FLOOR.top + random() * (FLOOR.bottom - FLOOR.top)),
  };
  return outOfGoal(spot);
}

/** A spot behind a goal line, where the goal stands, is moved in front of the goal. */
export function outOfGoal(spot: Spot): Spot {
  const { keeper, goals } = FIELD;
  if (spot.y < keeper.top - 6 || spot.y > keeper.bottom + 4) return spot;
  if (spot.x < goals.left.x + 5) return { x: round(goals.left.x + 5), y: spot.y };
  if (spot.x > goals.right.x - 5) return { x: round(goals.right.x - 5), y: spot.y };
  return spot;
}

/** Keeps a spot on the field. */
export function onFloor(spot: Spot): Spot {
  return {
    x: round(Math.min(FLOOR.right, Math.max(FLOOR.left, spot.x))),
    y: round(Math.min(FLOOR.bottom, Math.max(FLOOR.top, spot.y))),
  };
}

export function distance(a: Spot, b: Spot): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** How long the way takes at this pace (percent of the field per second), in milliseconds; never a jump. */
export function walkTime(from: Spot, to: Spot, pace: number): number {
  return Math.max(600, Math.round((distance(from, to) / pace) * 1000));
}

/** Who stands further down in the picture is in front, and a little bigger. */
export function depth(spot: Spot): { z: number; scale: number } {
  const share = Math.min(1, Math.max(0, (spot.y - FLOOR.top) / (FLOOR.bottom - FLOOR.top)));
  return { z: Math.round(spot.y * 10), scale: Math.round((0.84 + share * 0.26) * 100) / 100 };
}

export function round(value: number): number {
  return Math.round(value * 10) / 10;
}
