import type { AchievementCatalogueEntry, AchievementId, AchievementSettings, TeamMemberAwards } from '../api/types';
import { choiceOf, choicesFor, givable, sortedBy } from './by-hand';
import { achievements } from './catalogue';
import { INFOS } from './catalogue-list';
import { pointsText } from './model';

function entry(achievement: AchievementId, more: Partial<AchievementCatalogueEntry> = {}): AchievementCatalogueEntry {
  return {
    achievement,
    scope: 'TEAM',
    kind: 'REPEAT',
    rarity: 'COMMON',
    looks: 1,
    stars: [],
    enabledByDefault: true,
    computed: true,
    points: 10,
    items: [],
    secret: false,
    trophy: false,
    ...more,
  } as AchievementCatalogueEntry;
}

const CATALOGUE = achievements(INFOS, [
  entry('FIRST'),
  entry('TOKEN_FIGHT', { points: 15 }),
  entry('NO_SHOW', { points: -10 }),
  entry('PRACTICES', { kind: 'STARS', stars: [10, 25, 50] }),
  entry('TOP_SCORER', { kind: 'HOLDER', trophy: true }),
  entry('BEATEN'),
  entry('MASCOT', { scope: 'CLUB', kind: 'ONCE' }),
]);
const of = (id: AchievementId) => CATALOGUE.find((a) => a.id === id)!;
const on = (achievement: AchievementId, more: object = {}) => ({ achievement, enabled: true, look: 0, ...more });

const SETTINGS = {
  enabled: true,
  club: [
    { audience: 'ACTIVE', settings: [on('MASCOT')] },
    { audience: 'JUNIOR', settings: [on('MASCOT', { enabled: false })] },
  ],
  teams: [
    {
      team: { id: 't1', name: 'Team 1' },
      junior: false,
      settings: [on('FIRST'), on('TOKEN_FIGHT', { name: 'Chrampferin' }), on('NO_SHOW', { enabled: false }), on('PRACTICES'), on('TOP_SCORER'), on('BEATEN')],
      opponents: [],
    },
    { team: { id: 't2', name: 'Juniorinnen' }, junior: true, settings: [on('FIRST'), on('NO_SHOW')], opponents: [] },
  ],
} as unknown as AchievementSettings;

describe('By hand (ERR-73 to ERR-76)', () => {
  it('ERR-73: given can be what is earned once or again and again, never what is counted', () => {
    expect(givable(of('TOKEN_FIGHT'))).toBe(true);
    expect(givable(of('MASCOT'))).toBe(true);
    expect(givable(of('PRACTICES'))).toBe(false);
    expect(givable(of('TOP_SCORER'))).toBe(false);
    // A beaten opponent needs a match
    expect(givable(of('BEATEN'))).toBe(false);
  });

  it('ERR-76: the choices of a team are what it has switched on, the tokens first, under the name the team gave', () => {
    const groups = choicesFor(CATALOGUE, SETTINGS, 't1');
    expect(groups.map((g) => g.name)[0]).toBe('Vom Team');
    expect(groups[0].items).toEqual([{ id: 'TOKEN_FIGHT', name: 'Chrampferin', points: pointsText(15) }]);
    // Switched off (the Löli), counted (stars, a trophy) and the beaten opponent are not offered
    const ids = groups.flatMap((g) => g.items.map((i) => i.id));
    expect([...ids].sort()).toEqual(['FIRST', 'MASCOT', 'TOKEN_FIGHT']);
    // Every group has something in it
    expect(groups.every((g) => g.items.length > 0)).toBe(true);
  });

  it('ERR-76: what belongs to the club follows the switch for her kind of team', () => {
    // A junior team: the club switched «Okti» off for juniors, the team its Löli on
    const ids = choicesFor(CATALOGUE, SETTINGS, 't2').flatMap((g) => g.items.map((i) => i.id));
    expect([...ids].sort()).toEqual(['FIRST', 'NO_SHOW']);
    expect(choicesFor(CATALOGUE, SETTINGS, 'unknown')).toEqual([]);
    expect(choicesFor(CATALOGUE, null, 't1')).toEqual([]);
  });

  it('ERR-76: an achievement shows under the look the team picked', () => {
    const first = of('FIRST');
    expect(choiceOf(first, 0, null).name).toBe(first.name);
    // A look that does not exist is the first one
    expect(choiceOf(first, 99, undefined).name).toBe(first.name);
    expect(choiceOf(first, 0, 'Frühaufsteherin').name).toBe('Frühaufsteherin');
  });

  it('ERR-76: the members show as they come, or with the fewest points first', () => {
    const members = [{ points: 30 }, { points: -10 }, { points: 5 }] as TeamMemberAwards[];
    expect(sortedBy(members, 'name').map((m) => m.points)).toEqual([30, -10, 5]);
    expect(sortedBy(members, 'points').map((m) => m.points)).toEqual([-10, 5, 30]);
    // The list it was given stays as it is
    expect(members.map((m) => m.points)).toEqual([30, -10, 5]);
  });
});
