import type { AchievementCatalogueEntry, AchievementId, AchievementSetting } from '@stv/api/types';
import { Achievement, achievements, CATEGORIES, form, looks } from './catalogue';
import { INFOS } from './catalogue-list';
import { GLYPHS } from './glyphs';
import { beatenName, board, byCategory, idsOf, levelTitle, levelView, News, pointsRange, pointsText, rarityText, shown, toNews, toTell } from './model';
import { LEVELS, TOP_LEVEL, weeksTo } from './series';

/** What the backend says about an achievement, as far as the frontend needs it here. */
function entry(id: AchievementId, over: Partial<AchievementCatalogueEntry> = {}): AchievementCatalogueEntry {
  return {
    achievement: id,
    scope: 'TEAM',
    kind: 'REPEAT',
    rarity: 'COMMON',
    looks: 1,
    stars: [],
    starRarities: [],
    starPoints: [],
    secret: false,
    enabledByDefault: true,
    computed: true,
    points: 10,
    items: [{ item: 'TROOPER_HELMET' }],
    trophy: false,
    ...over,
  };
}

const CATALOGUE = achievements(INFOS, [
  entry('WEEK_DONE', { scope: 'CLUB', looks: 2 }),
  entry('PRACTICES', { kind: 'STARS', stars: [10, 25, 50, 100, 250], starRarities: ['COMMON', 'RARE', 'RARE', 'EPIC', 'LEGENDARY'], starPoints: [10, 25, 25, 50, 100] }),
  entry('TOKEN_FIGHT', { kind: 'HOLDER', trophy: true }),
  entry('SEASON_90', { rarity: 'EPIC' }),
  entry('TOP_SCORER', { kind: 'HOLDER', trophy: true }),
  entry('TENTH_GOAL', { looks: 2 }),
  entry('BEATEN', { secret: true }),
  entry('NO_SHOW', { rarity: 'LOELI', secret: true, enabledByDefault: false }),
]);

function of(id: AchievementId): Achievement {
  return CATALOGUE.find((a) => a.id === id)!;
}

function setting(id: AchievementId, over: Partial<AchievementSetting> = {}): AchievementSetting {
  return { achievement: id, enabled: true, look: 0, ...over };
}

describe('catalogue of the achievements', () => {
  it('has texts for every achievement the list names, each once', () => {
    const ids = INFOS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(INFOS.every((i) => i.name && i.how)).toBe(true);
    expect(INFOS.every((i) => CATEGORIES.some((c) => c.id === i.category))).toBe(true);
  });

  it('has a drawn icon for every look', () => {
    const missing = INFOS.flatMap((i) => looks(i)).filter((l) => !GLYPHS[l.icon]);
    expect(missing).toEqual([]);
  });

  it('takes what decides from the backend and leaves out what the backend does not know', () => {
    expect(CATALOGUE.map((a) => a.id)).toEqual([
      'WEEK_DONE',
      'PRACTICES',
      'SEASON_90',
      'TOP_SCORER',
      'TENTH_GOAL',
      'TOKEN_FIGHT',
      'BEATEN',
      'NO_SHOW',
    ]);
    expect(of('PRACTICES').stars).toEqual([10, 25, 50, 100, 250]);
    expect(of('NO_SHOW').secret).toBe(true);
  });

  it('shows the form of a name that fits the person, and both without a gender', () => {
    expect(form('Königin / König', 'FEMALE')).toBe('Königin');
    expect(form('Königin / König', 'MALE')).toBe('König');
    expect(form('Königin / König', null)).toBe('Königin / König');
    expect(form('Stammgast', 'MALE')).toBe('Stammgast');
  });

  it('has a title for every level of the series', () => {
    expect(TOP_LEVEL).toBe(18);
    expect(weeksTo(TOP_LEVEL)).toBe(174);
    expect(LEVELS.every((l) => l.title.length > 0)).toBe(true);
    expect(levelTitle(1, 'FEMALE')).toBe('Högeli-Setzerin');
    expect(levelTitle(99, 'MALE')).toBe('Herrscher über Raum, Zeit und Kalender');
  });
});

describe('an achievement as a person sees it', () => {
  it('is open until it is earned, and counts from the second time', () => {
    const open = shown(of('SEASON_90'), setting('SEASON_90'), undefined, 'FEMALE');
    expect(open).toMatchObject({ name: 'Trainings-Königin', earned: false, hidden: false, badge: null, when: null });

    const once = shown(of('SEASON_90'), setting('SEASON_90'), { count: 1, lastEarnedAt: '2026-11-23T06:00:00+01:00' }, 'MALE');
    expect(once).toMatchObject({ name: 'Trainings-König', earned: true, badge: null, when: '23.11.2026' });
    expect(shown(of('SEASON_90'), setting('SEASON_90'), { count: 3 }, null).badge).toBe('×3');
  });

  it('takes the look and the own name the team picked', () => {
    const cake = shown(of('TENTH_GOAL'), setting('TENTH_GOAL', { look: 1 }), undefined, null);
    expect(cake.name).toBe('Kuuuchen');
    expect(cake.icon).toBe(looks(of('TENTH_GOAL'))[1].icon);
    expect(shown(of('TENTH_GOAL'), setting('TENTH_GOAL', { look: 1, name: ' Prosecco ' }), undefined, null).name).toBe('Prosecco');
    // A look that does not exist falls back to the first
    expect(shown(of('TENTH_GOAL'), setting('TENTH_GOAL', { look: 7 }), undefined, null).name).toBe('Biiiier');
  });

  it('shows the stars and the way to the next one', () => {
    const none = shown(of('PRACTICES'), setting('PRACTICES'), { count: 0, value: 4 }, null);
    expect(none).toMatchObject({ earned: false, stars: 0, value: 4, count: 4, share: 0.4, badge: null });
    expect(none.next).toEqual({ have: 4, at: 10, unit: 'Trainings' });

    const two = shown(of('PRACTICES'), setting('PRACTICES'), { count: 2, value: 30 }, null);
    expect(two).toMatchObject({ earned: true, stars: 2, share: 0.2 });
    expect(two.next?.at).toBe(50);

    const all = shown(of('PRACTICES'), setting('PRACTICES'), { count: 5, value: 300 }, null);
    expect(all).toMatchObject({ stars: 5, next: null, share: 1 });
  });

  it('knows whether a challenge trophy is held right now', () => {
    expect(shown(of('TOP_SCORER'), setting('TOP_SCORER'), { count: 2, holding: true }, null)).toMatchObject({ held: true, earned: true });
    expect(shown(of('TOP_SCORER'), setting('TOP_SCORER'), { count: 2, holding: false }, null).held).toBe(false);
  });

  it('hides a secret one until it is found', () => {
    expect(shown(of('NO_SHOW'), setting('NO_SHOW'), undefined, null).hidden).toBe(true);
    expect(shown(of('NO_SHOW'), setting('NO_SHOW'), { count: 1 }, null).hidden).toBe(false);
  });

  it('names a beaten opponent as the team wants it', () => {
    const titles = [{ opponent: 'Red Devils March-Höfe', title: 'Exorzist' }, { opponent: 'Wild Goose' }];
    expect(beatenName('Red Devils March-Höfe', titles)).toBe('Exorzist');
    expect(beatenName('Wild Goose', titles)).toBe('Wild Goose besiegt');
    const beaten = shown(of('BEATEN'), setting('BEATEN'), { subject: 'Red Devils March-Höfe', count: 2 }, null, titles);
    expect(beaten).toMatchObject({ key: 'BEATEN:Red Devils March-Höfe', name: 'Exorzist', badge: '×2', hidden: false });
    // An opponent nobody set up or named is called by its name too, never «Gegner besiegt» (ERR-35)
    expect(shown(of('BEATEN'), setting('BEATEN'), { subject: 'UHC Musterdorf', season: 2026, count: 1 }, null, titles)).toMatchObject({
      key: 'BEATEN:2026:UHC Musterdorf',
      name: 'UHC Musterdorf besiegt',
      season: 2026,
    });
  });
});

describe('the banners of a team', () => {
  const settings = [setting('PRACTICES'), setting('SEASON_90', { enabled: false }), setting('BEATEN'), setting('WEEK_DONE')];

  it('lists what is switched on, in the order of the catalogue, by scope', () => {
    expect(board(CATALOGUE, 'TEAM', settings, [], null).map((s) => s.key)).toEqual(['PRACTICES', 'BEATEN']);
    expect(board(CATALOGUE, 'CLUB', settings, [], null).map((s) => s.key)).toEqual(['WEEK_DONE']);
  });

  it('gives every beaten opponent a banner of its own, and one «???» before the first win', () => {
    expect(board(CATALOGUE, 'TEAM', settings, [], null).find((s) => s.a.id === 'BEATEN')?.hidden).toBe(true);
    const earned = [
      { achievement: 'BEATEN' as const, subject: 'Wild Goose', count: 1, fresh: 0 },
      { achievement: 'BEATEN' as const, subject: 'UHC Musterdorf', count: 2, fresh: 1 },
    ];
    const banners = board(CATALOGUE, 'TEAM', settings, earned, null, [{ opponent: 'Wild Goose', title: 'Gansabhouet' }]);
    expect(banners.filter((s) => s.a.id === 'BEATEN').map((s) => s.name)).toEqual(['Gansabhouet', 'UHC Musterdorf besiegt']);
  });

  it('ERR-35: the same opponent beaten in two seasons is a banner per season, each with its own wins', () => {
    const earned = [
      { achievement: 'BEATEN' as const, subject: 'Wild Goose', season: 2027, count: 1, fresh: 1 },
      { achievement: 'BEATEN' as const, subject: 'Wild Goose', season: 2026, count: 2, fresh: 0 },
    ];
    const banners = board(CATALOGUE, 'TEAM', settings, earned, null).filter((s) => s.a.id === 'BEATEN');
    expect(banners.map((s) => [s.key, s.season, s.count, s.badge])).toEqual([
      ['BEATEN:2027:Wild Goose', 2027, 1, null],
      ['BEATEN:2026:Wild Goose', 2026, 2, '×2'],
    ]);
  });

  it('groups them by category and counts what is earned', () => {
    const groups = byCategory(board(CATALOGUE, 'TEAM', settings, [{ achievement: 'PRACTICES', count: 1, value: 12, fresh: 0 }], null));
    expect(groups.map((g) => [g.category.id, g.items.length, g.earned])).toEqual([
      ['presence', 1, 1],
      ['secret', 1, 0],
    ]);
  });
});

describe('the series', () => {
  it('shows the next title only if the level was reached once', () => {
    const known = levelView({ level: 7, weeks: 3, weeksToNext: 5, best: 8, total: 30 }, 'FEMALE');
    expect(known).toMatchObject({ level: 7, title: 'Senior Högeli Consultant', share: 0.6 });
    expect(known.next).toEqual({ level: 8, title: 'Head of Zusagen', of: 5 });

    const secret = levelView({ level: 8, weeks: 0, weeksToNext: 5, best: 8, total: 30 }, 'FEMALE');
    expect(secret.next).toEqual({ level: 9, title: null, of: 5 });
  });

  it('has nothing above the top', () => {
    expect(levelView({ level: 18, weeks: 4, best: 18, total: 200 }, null)).toMatchObject({ next: null, share: 1 });
  });
});

describe('news', () => {
  it('ERR-86: points a coach gave or took are told one by one, with what the coach wrote', () => {
    const at = '2026-11-23T06:00:00+01:00';
    const given = toNews({ id: 'p1', kind: 'POINTS', points: 20, name: 'Material versorgt', earnedAt: at }, CATALOGUE, null);
    expect(given).toEqual({ kind: 'points', id: 'p1', points: 20, note: 'Material versorgt' });
    const taken = toNews({ id: 'p2', kind: 'POINTS', points: -5, earnedAt: at }, CATALOGUE, null)!;
    expect(taken).toEqual({ kind: 'points', id: 'p2', points: -5, note: null });
    expect(pointsText(-5)).toBe('−5 Punkte');
    // They are never folded into the banner of many achievements
    expect(toTell([given!, taken]).map((n) => n.kind)).toEqual(['points', 'points']);
    expect(idsOf(taken)).toEqual(['p2']);
  });

  const at = '2026-11-23T06:00:00+01:00';

  it('announces a level of the series', () => {
    expect(toNews({ id: 'n1', kind: 'LEVEL_UP', level: 2, earnedAt: at }, CATALOGUE, 'MALE')).toEqual({
      kind: 'level',
      id: 'n1',
      change: 'up',
      level: 2,
      title: 'Högeli-Fachkraft',
    });
    expect(toNews({ id: 'n2', kind: 'LEVEL_DOWN', level: 0, earnedAt: at }, CATALOGUE, null)).toMatchObject({
      change: 'down',
      title: 'Schnupperlehre',
    });
    // ERR-12: on the long steps a missed week costs weeks, the level stays
    expect(toNews({ id: 'n3', kind: 'WEEKS_LOST', level: 12, earnedAt: at }, CATALOGUE, 'FEMALE')).toMatchObject({
      kind: 'level',
      change: 'back',
      level: 12,
      title: 'UNO-Sondergesandte für Anwesenheit',
    });
    expect(pointsText(25)).toBe('+25 Punkte');
    expect(pointsText(-20)).toBe('−20 Punkte');
    expect(pointsText(1)).toBe('+1 Punkt');
  });

  it('announces an achievement with the look and the name that apply', () => {
    const news = toNews({ id: 'n3', kind: 'ACHIEVEMENT', achievement: 'TENTH_GOAL', look: 1, name: 'Prosecco', earnedAt: at }, CATALOGUE, null);
    expect(news).toMatchObject({ kind: 'achievement', id: 'n3', shown: { name: 'Prosecco', earned: true } });
  });

  it('announces a star, a trophy and a beaten opponent', () => {
    const star = toNews({ id: 'n4', kind: 'STAR', achievement: 'PRACTICES', level: 2, earnedAt: at }, CATALOGUE, null);
    expect(star).toMatchObject({ shown: { stars: 2, value: 25 } });
    const trophy = toNews({ id: 'n5', kind: 'TROPHY', achievement: 'TOP_SCORER', earnedAt: at }, CATALOGUE, null);
    expect(trophy).toMatchObject({ shown: { held: true } });
    const beaten = toNews(
      { id: 'n6', kind: 'ACHIEVEMENT', achievement: 'BEATEN', subject: 'Wild Goose', season: 2026, name: 'Gansabhouet', earnedAt: at },
      CATALOGUE,
      null,
      [{ opponent: 'Wild Goose', title: 'Gansabhouet' }],
    );
    expect(beaten).toMatchObject({ shown: { name: 'Gansabhouet', season: 2026 } });
  });

  it('skips what the frontend has no texts for', () => {
    expect(toNews({ id: 'n7', kind: 'ACHIEVEMENT', achievement: 'HATTRICK', earnedAt: at }, CATALOGUE, null)).toBeNull();
  });

  it('ERR-51: up to three achievements are told one by one, more of them as one banner', () => {
    const earned = (id: string, points = 10): News => ({
      kind: 'achievement',
      id,
      shown: shown({ ...of('WEEK_DONE'), points }, undefined, { count: 1 }, null),
    });
    const level: News = { kind: 'level', id: 'l1', change: 'up', level: 2, title: 'Högeli-Fachkraft' };
    const three = [earned('a'), level, earned('b'), earned('c')];
    expect(toTell(three)).toEqual(three);
    // Four at once: one banner for them, the series still for itself
    const told = toTell([earned('a'), level, earned('b', 25), earned('c', -20), earned('d')]);
    expect(told).toEqual([level, { kind: 'many', id: 'many:a', ids: ['a', 'b', 'c', 'd'], count: 4, points: 25 }]);
    expect(idsOf(told[1])).toEqual(['a', 'b', 'c', 'd']);
    expect(idsOf(level)).toEqual(['l1']);
    expect(toTell([])).toEqual([]);
  });

  it('ERR-54: what she has not looked at yet is marked as new', () => {
    expect(shown(of('WEEK_DONE'), setting('WEEK_DONE'), { count: 3, fresh: 2 }, null).fresh).toBe(2);
    expect(shown(of('WEEK_DONE'), setting('WEEK_DONE'), { count: 3, fresh: 0 }, null).fresh).toBe(0);
    expect(shown(of('WEEK_DONE'), setting('WEEK_DONE'), undefined, null).fresh).toBe(0);
  });

  it('E-235: a banner with stars is as rare as its last star, and all stars are legendary', () => {
    const practices = of('PRACTICES');
    // Before the first star it shows what the first one is worth
    expect(shown(practices, undefined, undefined, null)).toMatchObject({ rarity: 'COMMON', points: 10, earned: false });
    expect(shown(practices, undefined, { count: 1, value: 12 }, null)).toMatchObject({ rarity: 'COMMON', points: 10 });
    expect(shown(practices, undefined, { count: 2, value: 30 }, null)).toMatchObject({ rarity: 'RARE', points: 25 });
    expect(shown(practices, undefined, { count: 4, value: 120 }, null)).toMatchObject({ rarity: 'EPIC', points: 50 });
    expect(shown(practices, undefined, { count: 5, value: 300 }, null)).toMatchObject({ rarity: 'LEGENDARY', points: 100 });
    expect(rarityText(practices)).toBe('Alltag bis Legendär');
    expect(pointsRange(practices)).toBe('+10 bis +100 Punkte');
    // Everything else keeps its one rarity
    const epic = of('SEASON_90');
    expect(shown(epic, undefined, { count: 3 }, null)).toMatchObject({ rarity: 'EPIC', points: 10 });
    expect(rarityText(epic)).toBe('Episch');
    expect(pointsRange(epic)).toBe('+10 Punkte');
  });

  it('ERR-46: a token counts the tokens, the tokens of the season, and whether its trophy is with her', () => {
    const token = shown(of('TOKEN_FIGHT'), undefined, { count: 4, value: 3, holding: true, held: 2 }, null);
    expect(token).toMatchObject({ earned: true, count: 4, value: 3, held: true, badge: '×4' });
    const before = shown(of('TOKEN_FIGHT'), undefined, { count: 1, value: 0, holding: false }, null);
    expect(before).toMatchObject({ earned: true, count: 1, value: 0, held: false });
  });
});
