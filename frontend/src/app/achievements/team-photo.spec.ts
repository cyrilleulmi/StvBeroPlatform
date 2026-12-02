import type { TeamPhotoMember } from '../api/types';
import { FLOOR, depth, hallHeight, labels, lineUp, rowsFor, stroll, walkTime } from './team-photo';

function member(id: string, firstName: string, lastName: string, role: 'PLAYER' | 'COACH' = 'PLAYER'): TeamPhotoMember {
  return { person: { id, firstName, lastName }, role, mascot: { personId: id, level: 0 } };
}

const TEAM = [
  member('a', 'Anna', 'Ammann'),
  member('b', 'Lea', 'Graf'),
  member('c', 'Lea', 'Huber'),
  member('d', 'Petra', 'Keller', 'COACH'),
  member('e', 'Sara', 'Lang'),
  member('f', 'Jana', 'Moser'),
];

describe('The «Teamfoto» (ERR-80)', () => {
  it('names everybody by her first name, with a letter of the last name where two share it', () => {
    const names = labels(TEAM);
    expect(names.get('a')).toBe('Anna');
    expect(names.get('b')).toBe('Lea G.');
    expect(names.get('c')).toBe('Lea H.');
  });

  it('lines the team up in rows, the coaches at the back and the longer row in front', () => {
    const spots = lineUp(TEAM, 4);
    expect(spots.size).toBe(6);
    expect(rowsFor(6, 4)).toBe(2);
    const back = TEAM.filter((m) => spots.get(m.person.id)!.y < 70).map((m) => m.person.id);
    const front = TEAM.filter((m) => spots.get(m.person.id)!.y >= 70).map((m) => m.person.id);
    // Three and three: the coach stands at the back, first in her row
    expect(back).toEqual(['a', 'b', 'd']);
    expect(front).toEqual(['c', 'e', 'f']);
    expect(spots.get('d')!.x).toBeLessThan(spots.get('a')!.x);
    // Every row stands in the middle, on the floor
    for (const row of [back, front]) {
      const xs = row.map((id) => spots.get(id)!.x);
      expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(50, 0);
    }
    for (const spot of spots.values()) {
      expect(spot.x).toBeGreaterThanOrEqual(FLOOR.left);
      expect(spot.x).toBeLessThanOrEqual(FLOOR.right);
      expect(spot.y).toBeGreaterThan(FLOOR.top);
      expect(spot.y).toBeLessThan(FLOOR.bottom);
    }
    // Seven in rows of four: three at the back, four in front
    const seven = lineUp([...TEAM, member('g', 'Kim', 'Roth')], 4);
    const ys = [...seven.values()].map((s) => s.y);
    expect(ys.filter((y) => y === Math.min(...ys))).toHaveLength(3);
    expect(ys.filter((y) => y === Math.max(...ys))).toHaveLength(4);
    // One row, and nobody at all
    expect(new Set([...lineUp(TEAM.slice(0, 3), 4).values()].map((s) => s.y)).size).toBe(1);
    expect(lineUp([], 4).size).toBe(0);
  });

  it('makes the hall as high as the rows need', () => {
    expect(hallHeight(6, 4, 62, 400)).toBe(400);
    expect(hallHeight(24, 4, 62, 400)).toBeGreaterThan(900);
    expect(hallHeight(24, 8, 84, 460)).toBeGreaterThanOrEqual(460);
  });

  it('lets a mascot stroll to any spot of the floor, never in a jump', () => {
    expect(stroll(() => 0)).toEqual({ x: FLOOR.left, y: FLOOR.top });
    expect(stroll(() => 1)).toEqual({ x: FLOOR.right, y: FLOOR.bottom });
    // 30 percent of the hall at 6 percent a second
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
