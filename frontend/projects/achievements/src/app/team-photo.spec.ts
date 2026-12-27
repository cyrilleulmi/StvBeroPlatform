import type { TeamPhotoMember } from '@stv/api/types';
import { FIELD, FLOOR, depth, labels, lineUp, outOfGoal, rowsFor, sections, stroll, walkTime } from './team-photo';

type Group = NonNullable<TeamPhotoMember['group']>;

const LINE_1: Group = { id: 'l1', type: 'LINE', name: 'Linie 1', sortOrder: 1 };
const LINE_2: Group = { id: 'l2', type: 'LINE', name: 'Linie 2', sortOrder: 2 };
const GOALIES: Group = { id: 'g', type: 'GOALIES', name: 'Goalies' };
const NAMES = { coaches: 'Coaches', none: 'Ohne Linie' };

function member(id: string, firstName: string, lastName: string, group?: Group, role: 'PLAYER' | 'COACH' = 'PLAYER'): TeamPhotoMember {
  return { person: { id, firstName, lastName }, role, group, mascot: { personId: id, level: 0 } };
}

/** By last name, as the platform gives them: a coach, two lines, a goalie and somebody without a line. */
const TEAM = [
  member('a', 'Anna', 'Ammann', LINE_2),
  member('b', 'Lea', 'Graf', LINE_1),
  member('c', 'Lea', 'Huber', LINE_1),
  member('d', 'Petra', 'Keller', undefined, 'COACH'),
  member('e', 'Sara', 'Lang', GOALIES),
  member('f', 'Jana', 'Moser', LINE_2),
  member('g', 'Kim', 'Roth'),
];
const PHONE = { perRow: 4, size: 62, least: 300, share: false };
const WIDE = { perRow: 8, size: 84, least: 360, share: true };

describe('The «Teamfoto» (ERR-80)', () => {
  it('names everybody by her first name, with a letter of the last name where two share it', () => {
    const names = labels(TEAM);
    expect(names.get('a')).toBe('Anna');
    expect(names.get('b')).toBe('Lea G.');
    expect(names.get('c')).toBe('Lea H.');
  });

  it('groups the line-up: the coaches, the lines in their order, the goalies, who has no line', () => {
    const groups = sections(TEAM, NAMES);
    expect(groups.map((g) => g.name)).toEqual(['Coaches', 'Linie 1', 'Linie 2', 'Goalies', 'Ohne Linie']);
    expect(groups.map((g) => g.kind)).toEqual(['COACHES', 'LINE', 'LINE', 'GOALIES', 'NONE']);
    expect(groups.map((g) => g.members.map((m) => m.person.id))).toEqual([['d'], ['b', 'c'], ['a', 'f'], ['e'], ['g']]);
    // A coach who is in a line of the team stands with the coaches
    const both = sections([member('x', 'Eva', 'Kunz', LINE_1, 'COACH'), member('y', 'Mia', 'Frei', LINE_1)], NAMES);
    expect(both.map((g) => [g.name, g.members.length])).toEqual([['Coaches', 1], ['Linie 1', 1]]);
    // A team without lines: the players stand together and need no name
    const plain = sections([member('x', 'Eva', 'Kunz'), member('y', 'Mia', 'Frei'), member('z', 'Pia', 'Ott', undefined, 'COACH')], NAMES);
    expect(plain.map((g) => [g.kind, g.name])).toEqual([['COACHES', 'Coaches'], ['NONE', '']]);
    expect(sections([], NAMES)).toEqual([]);
  });

  it('lines the groups up from the back to the front, each with its name above it', () => {
    const { spots, bands, height } = lineUp(sections(TEAM, NAMES), PHONE);
    expect(spots.size).toBe(7);
    const y = (id: string): number => spots.get(id)!.y;
    // The coach at the back, then Linie 1, Linie 2, the goalie, and Kim without a line in front
    expect(y('d')).toBeLessThan(y('b'));
    expect(y('b')).toBe(y('c'));
    expect(y('b')).toBeLessThan(y('a'));
    expect(y('a')).toBe(y('f'));
    expect(y('a')).toBeLessThan(y('e'));
    expect(y('e')).toBeLessThan(y('g'));
    expect(bands.map((b) => b.name)).toEqual(['Coaches', 'Linie 1', 'Linie 2', 'Goalies', 'Ohne Linie']);
    // The name of a group stands above its row, and every group stands in the middle
    for (const [band, id] of [[bands[0], 'd'], [bands[1], 'b'], [bands[4], 'g']] as const) expect(band.y).toBeLessThan(y(id));
    expect((spots.get('b')!.x + spots.get('c')!.x) / 2).toBeCloseTo(50, 0);
    expect(spots.get('d')!.x).toBe(50);
    // The field grows with the rows: five rows of a mascot with its name and the name of the group
    expect(height).toBeGreaterThan(5 * (62 + 24 + 22));
    for (const spot of spots.values()) {
      expect(spot.x).toBeGreaterThanOrEqual(FLOOR.left);
      expect(spot.x).toBeLessThanOrEqual(FLOOR.right);
      expect(spot.y).toBeGreaterThan(0);
      expect(spot.y).toBeLessThan(100);
    }
  });

  it('gives a big group rows as even as they can be, the longer one in front, and never lets rows cover each other', () => {
    const line = ['p', 'q', 'r', 's', 't'].map((id) => member(id, id, id, LINE_1));
    const { spots, height } = lineUp(sections(line, NAMES), PHONE);
    expect(rowsFor(5, 4)).toBe(2);
    const ys = [...spots.values()].map((s) => s.y);
    expect(ys.filter((y) => y === Math.min(...ys))).toHaveLength(2);
    expect(ys.filter((y) => y === Math.max(...ys))).toHaveLength(3);
    // A row needs a mascot at its biggest and the name below it
    expect(((Math.max(...ys) - Math.min(...ys)) / 100) * height).toBeGreaterThanOrEqual(62 + 24);
    // Few of them: the field keeps its least height
    expect(lineUp(sections(line.slice(0, 2), NAMES), PHONE).height).toBe(300);
    expect(lineUp([], PHONE).spots.size).toBe(0);
  });

  it('lets groups that fit share a row on a wide screen, but not the coaches', () => {
    const { spots, bands } = lineUp(sections(TEAM, NAMES), WIDE);
    const y = (id: string): number => spots.get(id)!.y;
    // Linie 1, Linie 2, the goalie and Kim are six: with the room between the groups they fit in one row of eight
    expect(y('d')).toBeLessThan(y('b'));
    expect(y('b')).toBe(y('a'));
    expect(y('a')).toBe(y('e'));
    expect(y('e')).toBe(y('g'));
    expect(spots.get('c')!.x).toBeLessThan(spots.get('a')!.x);
    expect(spots.get('f')!.x).toBeLessThan(spots.get('e')!.x);
    // Their names stand beside each other, each above its group
    const [line1, line2, goalies] = bands.slice(1, 4);
    expect(line1.y).toBe(line2.y);
    expect(line1.x + line1.width).toBeLessThan(line2.x);
    expect(line2.x + line2.width).toBeLessThan(goalies.x);
    // A line of five and a line of two fit, the goalie no longer: she starts the next row, with Kim
    const more = [...TEAM, ...['p', 'q', 'r'].map((id) => member(id, id, id, LINE_1))];
    const big = lineUp(sections(more, NAMES), WIDE).spots;
    expect(big.get('p')!.y).toBe(big.get('a')!.y);
    expect(big.get('a')!.y).toBeLessThan(big.get('e')!.y);
    expect(big.get('e')!.y).toBe(big.get('g')!.y);
    // On a phone every group has its rows to itself
    const phone = lineUp(sections(TEAM, NAMES), PHONE).spots;
    expect(phone.get('b')!.y).toBeLessThan(phone.get('a')!.y);
  });

  it('lets a mascot go to any spot of the field but not into a goal, never in a jump', () => {
    expect(stroll(() => 0)).toEqual({ x: FLOOR.left, y: FLOOR.top });
    expect(stroll(() => 1)).toEqual({ x: FLOOR.right, y: FLOOR.bottom });
    // Behind the goal line, where the goal stands: in front of it
    expect(outOfGoal({ x: 9, y: 52 })).toEqual({ x: FIELD.goals.left.x + 5, y: 52 });
    expect(outOfGoal({ x: 95, y: 52 })).toEqual({ x: FIELD.goals.right.x - 5, y: 52 });
    expect(outOfGoal({ x: 9, y: 20 })).toEqual({ x: 9, y: 20 });
    // 30 percent of the field at 6 percent a second
    expect(walkTime({ x: 20, y: 60 }, { x: 50, y: 60 }, 6)).toBe(5000);
    expect(walkTime({ x: 20, y: 60 }, { x: 20.5, y: 60 }, 6)).toBe(600);
  });

  it('puts who stands further down in front and draws her a little bigger', () => {
    const back = depth({ x: 50, y: FLOOR.top });
    const front = depth({ x: 50, y: FLOOR.bottom });
    expect(front.z).toBeGreaterThan(back.z);
    expect(front.scale).toBeGreaterThan(back.scale);
    expect(back.scale).toBe(0.84);
    expect(front.scale).toBe(1.1);
  });
});
