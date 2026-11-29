import type { TestPerson } from '../../api/types';
import { quickPersonas, rolesLine, searchPeople } from './quick-personas';

const T1 = { teamId: 't1', teamName: 'Team 1' };
const T2 = { teamId: 't2', teamName: 'Team 2' };

function person(
  loginKey: string,
  firstName: string,
  lastName: string,
  teams: TestPerson['teams'] = [],
  admin = false,
): TestPerson {
  return { loginKey, id: loginKey, firstName, lastName, admin, teams };
}

const alex = person('alex', 'Alex', 'Admin', [], true);
const petra = person('petra', 'Petra', 'Keller', [
  { ...T1, teamRole: 'COACH' },
  { ...T2, teamRole: 'PLAYER' },
]);
const marc = person('marc', 'Marc', 'Huber', [{ ...T2, teamRole: 'COACH' }]);
const anna = person('anna', 'Anna', 'Muster', [{ ...T1, teamRole: 'PLAYER' }]);
const eva = person('eva', 'Eva', 'Steiner', [{ ...T2, teamRole: 'PLAYER' }]);
const vera = person('vera', 'Vera', 'Studer');

describe('quickPersonas (E-112)', () => {
  it('picks an admin, a coach, a player of her team, a coach who also plays and a person without a team', () => {
    const quick = quickPersonas([vera, eva, anna, marc, petra, alex]);
    expect(quick.map((q) => [q.role, q.person.loginKey])).toEqual([
      ['admin', 'alex'],
      ['coach', 'marc'],
      ['player', 'eva'],
      ['coach-player', 'petra'],
      ['no-team', 'vera'],
    ]);
    expect(quick.find((q) => q.role === 'coach-player')?.why).toBe('Coach Team 1, Spielerin Team 2');
  });

  it('is the same choice in any order of the people', () => {
    const a = quickPersonas([alex, petra, marc, anna, eva, vera]).map((q) => q.person.loginKey);
    const b = quickPersonas([eva, vera, petra, anna, alex, marc]).map((q) => q.person.loginKey);
    expect(a).toEqual(b);
  });

  it('leaves out a role nobody has, and takes any player if the coach has none', () => {
    const quick = quickPersonas([anna, marc]);
    expect(quick.map((q) => [q.role, q.person.loginKey])).toEqual([
      ['coach', 'marc'],
      ['player', 'anna'],
    ]);
  });

  it('shows nothing without people', () => {
    expect(quickPersonas([])).toEqual([]);
  });

  it("adds a player of each of the first two women's teams (E-186)", () => {
    const W1 = { teamId: 'w1', teamName: 'Damen KF 1. Liga' };
    const W2 = { teamId: 'w2', teamName: 'Damen KF 3. Liga II' };
    const M1 = { teamId: 'm1', teamName: 'Herren KF 3. Liga' };
    const reto = person('reto', 'Reto', 'Amrein', [{ ...M1, teamRole: 'COACH' }]);
    const kevin = person('kevin', 'Kevin', 'Arnold', [{ ...M1, teamRole: 'PLAYER' }]);
    const kim = person('kim', 'Kim', 'Bossert', [{ ...W1, teamRole: 'PLAYER' }]);
    const lea = person('lea', 'Lea', 'Brun', [{ ...W1, teamRole: 'PLAYER' }]);
    const veraA = person('vera', 'Vera', 'Achermann', [{ ...W2, teamRole: 'PLAYER' }]);
    const keller = person('petra', 'Petra', 'Keller', [
      { ...W1, teamRole: 'COACH' },
      { ...W2, teamRole: 'PLAYER' },
    ]);
    const quick = quickPersonas([keller, lea, kim, veraA, kevin, reto, alex]);
    expect(quick.map((q) => [q.role, q.person.loginKey])).toEqual([
      ['admin', 'alex'],
      ['coach', 'reto'],
      ['player', 'kevin'],
      ['women-1', 'kim'],
      ['women-2', 'vera'],
      ['coach-player', 'petra'],
    ]);
    expect(quick.find((q) => q.role === 'women-2')?.why).toBe('Spielerin Damen KF 3. Liga II');
  });

  it("does not name a person twice: the player tile already is of the first women's team", () => {
    const W1 = { teamId: 'w1', teamName: 'Damen KF 1. Liga' };
    const coach = person('moni', 'Monika', 'Stalder', [{ ...W1, teamRole: 'COACH' }]);
    const kim = person('kim', 'Kim', 'Bossert', [{ ...W1, teamRole: 'PLAYER' }]);
    const lea = person('lea', 'Lea', 'Brun', [{ ...W1, teamRole: 'PLAYER' }]);
    expect(quickPersonas([lea, kim, coach]).map((q) => [q.role, q.person.loginKey])).toEqual([
      ['coach', 'moni'],
      ['player', 'kim'],
      ['women-1', 'lea'],
    ]);
  });
});

describe('rolesLine', () => {
  it('names admin, teams with roles, or no team', () => {
    expect(rolesLine(alex)).toBe('Admin');
    expect(rolesLine(anna)).toBe('Spielerin Team 1');
    expect(rolesLine(vera)).toBe('Ohne Team');
  });
});

describe('searchPeople', () => {
  const all = [vera, petra, anna, alex];

  it('lists everybody once by last name without a search', () => {
    expect(searchPeople(all, '').map((p) => p.loginKey)).toEqual(['alex', 'petra', 'anna', 'vera']);
  });

  it('finds by first name, last name or key, case does not matter, every word must match', () => {
    expect(searchPeople(all, 'KEL').map((p) => p.loginKey)).toEqual(['petra']);
    expect(searchPeople(all, 'anna muster').map((p) => p.loginKey)).toEqual(['anna']);
    expect(searchPeople(all, 'anna keller')).toEqual([]);
  });
});
