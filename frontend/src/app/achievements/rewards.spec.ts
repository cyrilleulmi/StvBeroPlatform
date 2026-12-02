import type { AchievementCatalogueEntry, AchievementId, MascotItemEntry, MascotItemId } from '../api/types';
import { achievements } from './catalogue';
import { EVALUATED, evaluation, SOURCES } from './catalogue-evaluation';
import { INFOS } from './catalogue-list';
import { ITEMS } from './mascot-items';
import { board } from './model';
import { rewardCount, rewardGroups } from './rewards';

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
  entry('WEEK_DONE', { scope: 'CLUB', looks: 2 }),
  entry('PRACTICES', { kind: 'STARS', stars: [10, 25, 50] }),
  entry('DRIVER'),
  entry('COACH_PRACTICES', { kind: 'STARS', stars: [10, 25], earnedBy: 'COACH' }),
  entry('LEAD', { earnedBy: 'PLAYER' }),
  entry('TOP_SCORER', { kind: 'HOLDER', trophy: true }),
  entry('MVP'),
  entry('SANTA', { secret: true }),
]);

function gadget(item: MascotItemId, more: Partial<MascotItemEntry>): MascotItemEntry {
  return { item, slot: ITEMS[item].slot, source: 'ACHIEVEMENT', owned: false, ...more };
}

const ENTRIES: MascotItemEntry[] = [
  gadget('CORAL', { source: 'FREE' }),
  gadget('MINT', { source: 'SHOP', price: 10 }),
  gadget('TOP_HAT', { source: 'LEVEL', level: 9 }),
  gadget('TROOPER_HELMET', { achievement: 'WEEK_DONE' }),
  gadget('TOWEL', { achievement: 'PRACTICES' }),
  gadget('TAXI_SIGN', { achievement: 'DRIVER' }),
  gadget('CONE_HAT', { achievement: 'COACH_PRACTICES' }),
  gadget('BOSS_BADGE', { achievement: 'LEAD' }),
  gadget('GOLDEN_BLADE', { achievement: 'TOP_SCORER' }),
  gadget('SLAPSHOT', { achievement: 'TOP_SCORER' }),
  gadget('TROPHY', { achievement: 'MVP' }),
  gadget('MVP_STAR', { source: 'TITLE', achievement: 'MVP' }),
  gadget('SANTA_HAT', { achievement: 'SANTA' }),
];

const rows = () => rewardGroups(CATALOGUE, ENTRIES, 'FEMALE').flatMap((g) => g.rows);
const row = (id: AchievementId) => rows().find((r) => r.a.id === id)!;

describe('Which achievement gives which gadget (ERR-77)', () => {
  it('ERR-77: every achievement stands in its category, in the order of the catalogue', () => {
    const groups = rewardGroups(CATALOGUE, ENTRIES, null);
    expect(groups.map((g) => g.category.id)).toEqual(['answers', 'presence', 'statistics', 'driving', 'coaching', 'secret']);
    expect(groups.find((g) => g.category.id === 'coaching')!.rows.map((r) => r.a.id)).toEqual(['COACH_PRACTICES', 'LEAD']);
    expect(rewardCount(groups)).toEqual({ achievements: 8, gadgets: 10 });
  });

  it('ERR-77: only the gadgets of achievements show, not those of the shop, of the series or the free ones', () => {
    const shownGadgets = rows().flatMap((r) => r.gadgets.map((g) => g.item.id));
    expect(shownGadgets).not.toContain('CORAL');
    expect(shownGadgets).not.toContain('MINT');
    expect(shownGadgets).not.toContain('TOP_HAT');
    expect(row('TOP_SCORER').gadgets.map((g) => g.item.id)).toEqual(['GOLDEN_BLADE', 'SLAPSHOT']);
    expect(row('TOP_SCORER').gadgets.map((g) => g.place)).toEqual(['Schaufel', 'Animation']);
  });

  it('ERR-77: the design of a title counts to its achievement and says that it is worn only while it is held', () => {
    const mvp = row('MVP').gadgets;
    expect(mvp.map((g) => [g.item.id, g.whileHeld])).toEqual([
      ['TROPHY', false],
      ['MVP_STAR', true],
    ]);
  });

  it('ERR-77: the banner hangs as earned in full, and nothing is secret', () => {
    expect(row('PRACTICES').banner.stars).toBe(3);
    expect(row('PRACTICES').banner.next).toBeNull();
    expect(row('TOP_SCORER').banner.held).toBe(true);
    expect(row('SANTA').banner.hidden).toBe(false);
    expect(row('DRIVER').banner.earned).toBe(true);
    // The form of the person who looks, and the names of the other looks
    expect(row('LEAD').banner.name).toBe('Chefin vom Dienst');
    expect(row('WEEK_DONE').otherNames).toEqual(['Wochenwunder']);
    expect(row('DRIVER').otherNames).toEqual([]);
  });

  it('ERR-77: every achievement says in a sentence what it is evaluated from', () => {
    expect(row('TOP_SCORER').evaluation).toContain('Spielbericht von swiss unihockey');
    expect(row('LEAD').evaluation).toContain('Sonderberechtigung');
    expect(evaluation('LIGHTNING')).toContain('von Hand');
    for (const info of INFOS) {
      expect(SOURCES[EVALUATED[info.id]], info.id).toBeTruthy();
    }
    // No source that nothing uses
    expect(new Set(Object.values(EVALUATED)).size).toBe(Object.keys(SOURCES).length);
  });
});

describe('Coaching (ERR-30)', () => {
  const settings = CATALOGUE.filter((a) => a.scope === 'TEAM').map((a) => ({ achievement: a.id, enabled: true, look: 0 }));
  const ids = (role?: 'COACH' | 'PLAYER', earned: { achievement: AchievementId; count: number; fresh: number }[] = []) =>
    board(CATALOGUE, 'TEAM', settings, earned, null, [], role).map((s) => s.a.id);

  it('ERR-30: a member sees the banners her role in the team can earn', () => {
    expect(ids('PLAYER')).toContain('LEAD');
    expect(ids('PLAYER')).not.toContain('COACH_PRACTICES');
    expect(ids('COACH')).toContain('COACH_PRACTICES');
    expect(ids('COACH')).not.toContain('LEAD');
    // What everybody can earn shows for both
    expect(ids('COACH')).toContain('PRACTICES');
    expect(ids('PLAYER')).toContain('PRACTICES');
  });

  it('ERR-30: what she has shows whatever she is now, and without a role everything shows', () => {
    expect(ids('COACH', [{ achievement: 'LEAD', count: 2, fresh: 0 }])).toContain('LEAD');
    expect(ids()).toEqual(expect.arrayContaining(['LEAD', 'COACH_PRACTICES']));
  });

  it('ERR-30: the three have a look, a gadget with a drawing and a category of their own', () => {
    for (const id of ['COACH_PRACTICES', 'COACH_WINS', 'LEAD'] as const) {
      expect(INFOS.find((i) => i.id === id)?.category).toBe('coaching');
    }
    for (const id of ['CONE_HAT', 'TACTICS_BOARD', 'BOSS_BADGE'] as const) {
      expect(ITEMS[id].shapes?.length, id).toBeGreaterThan(2);
    }
  });
});
