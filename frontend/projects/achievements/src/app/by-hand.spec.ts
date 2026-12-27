import type { AchievementCatalogueEntry, AchievementEarned, AchievementId, AchievementSettings, GivenAward, TeamMemberAwards } from '@stv/api/types';
import {
  actionHints,
  applying,
  choiceOf,
  choicesFor,
  earnedOf,
  feed,
  hasText,
  lately,
  markOf,
  removable,
  resettable,
  sortedBy,
  trophies,
  usualOf,
  workingOn,
} from './by-hand';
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
    starRarities: [],
    starPoints: [],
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
  entry('TOKEN_FIGHT', { points: 15, kind: 'HOLDER', trophy: true }),
  entry('NO_SHOW', { points: -10 }),
  entry('PRACTICES', { kind: 'STARS', stars: [10, 25, 50], starRarities: ['RARE', 'EPIC', 'LEGENDARY'], starPoints: [25, 50, 100] }),
  entry('KILOMETRES', { kind: 'STARS', stars: [100, 250], starRarities: ['EPIC', 'LEGENDARY'], starPoints: [50, 100] }),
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
      settings: [
        on('FIRST'),
        on('TOKEN_FIGHT', { name: 'Chrampferin' }),
        on('NO_SHOW', { enabled: false }),
        on('PRACTICES'),
        on('KILOMETRES'),
        on('TOP_SCORER'),
        on('BEATEN'),
      ],
      opponents: [],
    },
    { team: { id: 't2', name: 'Juniorinnen' }, junior: true, settings: [on('FIRST'), on('NO_SHOW')], opponents: [] },
  ],
} as unknown as AchievementSettings;

/** A member as the backend gives her, with what she has. */
function member(id: string, firstName: string, more: Partial<TeamMemberAwards> = {}): TeamMemberAwards {
  return { person: { id, firstName, lastName: 'Muster' }, takesPart: true, level: 0, points: 0, awards: 0, earned: [], recent: [], gifts: [], ...more };
}
const has = (achievement: AchievementId, more: Partial<AchievementEarned> = {}): AchievementEarned => ({ achievement, count: 0, fresh: 0, ...more });
const award = (id: string, achievement: AchievementId, earnedAt: string, more: Partial<GivenAward> = {}): GivenAward => ({
  id,
  achievement,
  earnedAt,
  byHand: false,
  trophy: false,
  ...more,
});
const APPLY = applying(CATALOGUE, SETTINGS, 't1');

describe('The overview of a team for coaches (ERR-73 to ERR-76, ERR-82 to ERR-85)', () => {
  it('ERR-76, ERR-83: the choices of a team are everything it has switched on, the tokens first, under the name the team gave', () => {
    const groups = choicesFor(CATALOGUE, SETTINGS, 't1');
    expect(groups.map((g) => g.name)[0]).toBe('Vom Team');
    expect(groups[0].items).toEqual([{ id: 'TOKEN_FIGHT', name: 'Chrampferin', points: pointsText(15), kind: 'HOLDER', token: true }]);
    // What is switched off (the Löli) is not offered; stars, a trophy and the beaten opponent are (ERR-83)
    const ids = groups.flatMap((g) => g.items.map((i) => i.id));
    expect([...ids].sort()).toEqual(['BEATEN', 'FIRST', 'KILOMETRES', 'MASCOT', 'PRACTICES', 'TOKEN_FIGHT', 'TOP_SCORER']);
    // Stars say what the first and the last one give
    expect(groups.flatMap((g) => g.items).find((c) => c.id === 'PRACTICES')?.points).toBe('+25 bis +100 Punkte');
    // Every group has something in it
    expect(groups.every((g) => g.items.length > 0)).toBe(true);
  });

  it('ERR-82: what a member has of an achievement shows in the list a coach picks from', () => {
    const token = choiceOf(of('TOKEN_FIGHT'), 0, null);
    const stars = choiceOf(of('PRACTICES'), 0, null);
    const trophy = choiceOf(of('TOP_SCORER'), 0, null);
    const again = choiceOf(of('BEATEN'), 0, null);
    expect(hasText(token, [])).toBeNull();
    expect(hasText(token, [has('TOKEN_FIGHT', { count: 3, holding: true })])).toBe('hat 3×');
    expect(hasText(stars, [has('PRACTICES', { count: 2, value: 30 })])).toBe('hat ★★');
    // On the way to the first star she has no star yet
    expect(hasText(stars, [has('PRACTICES', { count: 0, value: 4 })])).toBeNull();
    expect(hasText(trophy, [has('TOP_SCORER', { count: 2, holding: true })])).toBe('hat ihn');
    expect(hasText(trophy, [has('TOP_SCORER', { count: 2, holding: false })])).toBe('hatte ihn 2×');
    // Every beaten opponent is an entry of its own
    expect(hasText(again, [has('BEATEN', { count: 1, subject: 'A' }), has('BEATEN', { count: 1, subject: 'B' })])).toBe('hat 2×');
    const m = member('p1', 'Anna', { earned: [has('BEATEN', { count: 1, subject: 'A' }), has('FIRST', { count: 1 }), has('BEATEN', { count: 1, subject: 'B' })] });
    expect(earnedOf(m, 'BEATEN').map((e) => e.subject)).toEqual(['A', 'B']);
    expect(earnedOf(member('p2', 'Lea', { earned: undefined }), 'FIRST')).toEqual([]);
  });

  it('ERR-84: removing needs an award, resetting an award or something counted', () => {
    const stars = choiceOf(of('PRACTICES'), 0, null);
    const again = choiceOf(of('FIRST'), 0, null);
    expect(removable([])).toBe(false);
    expect(removable([has('FIRST', { count: 1 })])).toBe(true);
    expect(resettable(again, [])).toBe(false);
    expect(resettable(again, [has('FIRST', { count: 2 })])).toBe(true);
    // Counted on the way to the first star: nothing to remove, but something to reset
    const onTheWay = [has('PRACTICES', { count: 0, value: 4 })];
    expect(removable(onTheWay)).toBe(false);
    expect(resettable(stars, onTheWay)).toBe(true);
    expect(resettable(stars, [has('PRACTICES', { count: 0, value: 0 })])).toBe(false);
  });

  it('ERR-83, ERR-84: the hints say what the three actions do with this kind of achievement', () => {
    expect(actionHints(choiceOf(of('PRACTICES'), 0, null)).give).toContain('nächsten Stern');
    expect(actionHints(choiceOf(of('PRACTICES'), 0, null)).reset).toContain('ab null');
    expect(actionHints(choiceOf(of('TOP_SCORER'), 0, null)).give).toContain('Wanderpokal');
    // A token is a trophy by kind, but it is given like an award: its trophy follows (ERR-46)
    expect(actionHints(choiceOf(of('TOKEN_FIGHT'), 0, null)).give).toContain('eines mehr');
    expect(actionHints(choiceOf(of('MASCOT'), 0, null)).give).toContain('nur einmal');
    expect(actionHints(choiceOf(of('FIRST'), 0, null)).remove).toContain('neuste');
  });

  it('ERR-82: what the team earned lately is one list, newest first, and nobody fills it alone', () => {
    const anna = member('p1', 'Anna', {
      recent: [
        award('a4', 'FIRST', '2026-11-24T10:00:00+01:00'),
        award('a3', 'PRACTICES', '2026-11-23T10:00:00+01:00', { level: 2 }),
        award('a2', 'TOKEN_FIGHT', '2026-11-22T10:00:00+01:00', { trophy: true }),
        award('a1', 'TOKEN_FIGHT', '2026-11-22T10:00:00+01:00', { byHand: true }),
        award('a0', 'FIRST', '2026-11-01T10:00:00+01:00'),
      ],
    });
    const lea = member('p2', 'Lea', {
      recent: [award('l2', 'TOP_SCORER', '2026-11-23T18:00:00+01:00', { trophy: true }), award('l1', 'BEATEN', '2026-11-20T10:00:00+01:00', { subject: 'Red Devils' })],
    });
    const list = feed(CATALOGUE, APPLY, [anna, lea], 12, 3);
    // The trophy of a token is told with its token; of Anna only the newest three
    expect(list.map((i) => i.award.id)).toEqual(['a4', 'l2', 'a3', 'a1', 'l1']);
    expect(list[0].person.firstName).toBe('Anna');
    // The banner hangs as it does for her: with the star it is, as the trophy she holds, for the opponent she beat
    expect(list[2].shown).toMatchObject({ stars: 2, rarity: 'EPIC', earned: true });
    expect(list[1].shown).toMatchObject({ held: true, earned: true });
    expect(list[4].shown).toMatchObject({ subject: 'Red Devils', name: 'Red Devils besiegt' });
    // With the name the team gave that win (ERR-35)
    const named = feed(CATALOGUE, APPLY, [anna, lea], 12, 3, [{ opponent: 'Red Devils', title: 'Exorzist' }]);
    expect(named[4].shown.name).toBe('Exorzist');
    expect(feed(CATALOGUE, APPLY, [anna, lea], 2).map((i) => i.award.id)).toEqual(['a4', 'l2']);
    expect(feed(CATALOGUE, APPLY, [])).toEqual([]);
  });

  it('ERR-82: the challenge trophies of the team show who holds each, the tokens with their number of the season', () => {
    const anna = member('p1', 'Anna', { earned: [has('TOKEN_FIGHT', { count: 5, value: 3, holding: true }), has('TOP_SCORER', { count: 1, holding: false })] });
    const lea = member('p2', 'Lea', { earned: [has('TOKEN_FIGHT', { count: 3, value: 3, holding: true })] });
    const rows = trophies(CATALOGUE, APPLY, [anna, lea]);
    // In the order of the catalogue
    const ids = CATALOGUE.filter((a) => a.kind === 'HOLDER').map((a) => a.id);
    expect(rows.map((r) => r.shown.a.id)).toEqual(ids);
    const token = rows.find((r) => r.shown.a.id === 'TOKEN_FIGHT')!;
    const scorer = rows.find((r) => r.shown.a.id === 'TOP_SCORER')!;
    expect(token.shown.name).toBe('Chrampferin');
    expect(token.holders).toEqual([
      { person: anna.person, detail: '3× diese Saison' },
      { person: lea.person, detail: '3× diese Saison' },
    ]);
    // Nobody holds it right now: it shows all the same, as one nobody has
    expect(scorer.holders).toEqual([]);
    expect(scorer.shown).toMatchObject({ earned: false, held: false, hidden: false });
    expect(token.shown).toMatchObject({ earned: true, held: true });
  });

  it('ERR-82: what a member works on is the next level of her series and the stars she is closest to', () => {
    const anna = member('p1', 'Anna', {
      series: { level: 3, weeks: 1, weeksToNext: 2, best: 4, total: 9 },
      earned: [has('PRACTICES', { count: 1, value: 22 }), has('KILOMETRES', { count: 0, value: 40 }), has('FIRST', { count: 4 })],
    });
    const list = workingOn(CATALOGUE, APPLY, anna);
    expect(list.map((w) => w.key)).toEqual(['series', 'PRACTICES', 'KILOMETRES']);
    expect(list[0]).toMatchObject({ name: 'Antwort-Serie: Level 4', text: '1 von 2 Wochen pünktlich bis zum nächsten Level', share: 0.5 });
    expect(list[1].name).toBe(`${of('PRACTICES').name} ★`);
    expect(list[1].text).toBe(`22 von 25 ${of('PRACTICES').unit} bis zum nächsten Stern`);
    expect(list[1].share).toBeCloseTo(0.8);
    expect(list[2].share).toBeCloseTo(0.4);
    expect(workingOn(CATALOGUE, APPLY, anna, 1).map((w) => w.key)).toEqual(['series', 'PRACTICES']);
    // At the top of the series, with all stars or with nothing counted there is nothing to work on
    const done = member('p2', 'Lea', {
      series: { level: 18, weeks: 0, best: 18, total: 200 },
      earned: [has('PRACTICES', { count: 3, value: 80 }), has('KILOMETRES', { count: 0, value: 0 })],
    });
    expect(workingOn(CATALOGUE, APPLY, done)).toEqual([]);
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

  it('ERR-85: the last four weeks list who got how much, the most first, under the names the team sees', () => {
    const got = (awards: number, byHand: number, by: [AchievementId, number][]) => ({
      lately: { awards, byHand, by: by.map(([achievement, count]) => ({ achievement, count })) },
    });
    const members = [
      member('a', 'Anna', got(1, 0, [['FIRST', 1]])),
      member('b', 'Bea', got(6, 2, [['TOKEN_FIGHT', 4], ['BEATEN', 2]])),
      member('c', 'Cleo', got(0, 0, [])),
      member('d', 'Dana', { takesPart: false }),
      member('e', 'Eva', got(2, 0, [['PRACTICES', 2]])),
    ];
    const result = lately(CATALOGUE, APPLY, members);
    // Who takes no part is left out and does not count for what is usual: the median of 0, 1, 2 and 6
    expect(result.usual).toBe(1);
    expect(result.rows.map((r) => [r.person.firstName, r.count, r.mark])).toEqual([
      ['Bea', 6, 'many'],
      ['Eva', 2, null],
      ['Anna', 1, null],
      ['Cleo', 0, null],
    ]);
    const bea = result.rows[0];
    expect(bea.what).toBe(`4× Chrampferin, 2× ${of('BEATEN').name}`);
    expect(bea.byHand).toBe(2);
    expect(bea.share).toBe(1);
    expect(result.rows[1].share).toBeCloseTo(2 / 6);
    expect(result.rows[3]).toMatchObject({ what: '', share: 0, byHand: 0 });
    // Nobody got anything: no bar, nobody stands out
    const quiet = lately(CATALOGUE, APPLY, [member('a', 'Anna'), member('b', 'Bea'), member('c', 'Cleo')]);
    expect(quiet.usual).toBe(0);
    expect(quiet.rows.map((r) => [r.share, r.mark])).toEqual([[0, null], [0, null], [0, null]]);
  });

  it('ERR-85: what is usual is the median, and who stands out has clearly more or clearly fewer', () => {
    expect(usualOf([])).toBe(0);
    expect(usualOf([5])).toBe(5);
    expect(usualOf([9, 1, 3])).toBe(3);
    expect(usualOf([1, 2, 4, 40])).toBe(3);
    expect(usualOf([0, 0, 1, 12])).toBe(0);
    // Many: at least three more than usual and at least twice as many
    expect(markOf(3, 0, 5)).toBe('many');
    expect(markOf(2, 0, 5)).toBeNull();
    expect(markOf(7, 4, 5)).toBeNull();
    expect(markOf(8, 4, 5)).toBe('many');
    // Few: at least two fewer than usual and at most half as many
    expect(markOf(0, 1, 5)).toBeNull();
    expect(markOf(0, 2, 5)).toBe('few');
    expect(markOf(1, 2, 5)).toBeNull();
    expect(markOf(2, 4, 5)).toBe('few');
    expect(markOf(3, 4, 5)).toBeNull();
    expect(markOf(3, 6, 5)).toBe('few');
    // In a team of two nobody stands out
    expect(markOf(9, 0, 2)).toBeNull();
  });
});
