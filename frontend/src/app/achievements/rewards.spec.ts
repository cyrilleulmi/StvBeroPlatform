import type { AchievementCatalogueEntry, AchievementId, MascotItemEntry, MascotItemId } from '../api/types';
import { achievements } from './catalogue';
import { EVALUATED, evaluation, SOURCES } from './catalogue-evaluation';
import { INFOS } from './catalogue-list';
import { gadgetsFor, gadgetSummary, nextStarGadget } from './gadgets';
import { GLYPHS } from './glyphs';
import { ITEMS } from './mascot-items';
import { OPPONENT_BACKGROUNDS, OPPONENT_FRIENDS, OPPONENT_GLASSES, OPPONENT_HANDS, OPPONENT_HATS, OPPONENT_NECKS } from './mascot-opponents';
import { board } from './model';
import { OPPONENT_ICONS, opponentIcon } from './opponents';
import { CUP, TROPHIES, trophyOf } from './mascot-shelf';
import { rewardCount, rewardGroups } from './rewards';
import { groups } from './wardrobe';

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
  entry('WEEK_DONE', { scope: 'CLUB', looks: 2 }),
  entry('PRACTICES', {
    kind: 'STARS',
    stars: [10, 25, 50],
    items: [
      { item: 'TOWEL_1', star: 1 },
      { item: 'TOWEL_2', star: 2 },
      { item: 'TOWEL_3', star: 3 },
    ],
  }),
  entry('KILOMETRES', {
    kind: 'STARS',
    stars: [100, 250],
    items: [{ item: 'ROAD' }, { item: 'CAR_FISH_1', star: 1 }, { item: 'CAR_FISH_2', star: 2 }],
  }),
  entry('DRIVER'),
  entry('COACH_PRACTICES', { kind: 'STARS', stars: [10, 25], earnedBy: 'COACH' }),
  entry('LEAD', { earnedBy: 'PLAYER' }),
  entry('TOP_SCORER', { kind: 'HOLDER', trophy: true }),
  entry('MVP'),
  entry('SANTA', { secret: true }),
  entry('BEATEN', {
    secret: true,
    items: [{ item: 'EYE_PATCH' }, { item: 'SUN_MASK', subject: 'Wild Goose' }, { item: 'DEVIL_HORNS', subject: 'Red Devils March-Höfe' }],
  }),
]);

function gadget(item: MascotItemId, more: Partial<MascotItemEntry>): MascotItemEntry {
  return { item, slot: ITEMS[item].slot, source: 'ACHIEVEMENT', owned: false, ...more };
}

const ENTRIES: MascotItemEntry[] = [
  gadget('CORAL', { source: 'FREE' }),
  gadget('MINT', { source: 'SHOP', price: 10 }),
  gadget('TOP_HAT', { source: 'LEVEL', level: 9 }),
  gadget('TROOPER_HELMET', { achievement: 'WEEK_DONE' }),
  gadget('TOWEL_1', { achievement: 'PRACTICES', star: 1 }),
  gadget('TOWEL_2', { achievement: 'PRACTICES', star: 2 }),
  gadget('TOWEL_3', { achievement: 'PRACTICES', star: 3 }),
  gadget('ROAD', { achievement: 'KILOMETRES' }),
  gadget('CAR_FISH_1', { achievement: 'KILOMETRES', star: 1 }),
  gadget('CAR_FISH_2', { achievement: 'KILOMETRES', star: 2 }),
  gadget('TAXI_SIGN', { achievement: 'DRIVER' }),
  gadget('CONE_HAT_1', { achievement: 'COACH_PRACTICES', star: 1 }),
  gadget('BOSS_BADGE', { achievement: 'LEAD' }),
  gadget('GOLDEN_BLADE', { achievement: 'TOP_SCORER' }),
  gadget('SLAPSHOT', { achievement: 'TOP_SCORER' }),
  gadget('TROPHY', { achievement: 'MVP' }),
  gadget('MVP_STAR', { source: 'TITLE', achievement: 'MVP' }),
  gadget('SANTA_HAT', { achievement: 'SANTA' }),
  gadget('EYE_PATCH', { achievement: 'BEATEN' }),
  gadget('SUN_MASK', { achievement: 'BEATEN', subject: 'Wild Goose' }),
  gadget('DEVIL_HORNS', { achievement: 'BEATEN', subject: 'Red Devils March-Höfe' }),
];

const rows = () => rewardGroups(CATALOGUE, ENTRIES, 'FEMALE').flatMap((g) => g.rows);
const row = (id: AchievementId) => rows().find((r) => r.a.id === id)!;

describe('Which achievement gives which gadget (ERR-77)', () => {
  it('ERR-77: every achievement stands in its category, in the order of the catalogue', () => {
    const groups = rewardGroups(CATALOGUE, ENTRIES, null);
    expect(groups.map((g) => g.category.id)).toEqual(['answers', 'presence', 'statistics', 'driving', 'coaching', 'secret']);
    expect(groups.find((g) => g.category.id === 'coaching')!.rows.map((r) => r.a.id)).toEqual(['COACH_PRACTICES', 'LEAD']);
    expect(rewardCount(groups)).toEqual({ achievements: 10, gadgets: 18, trophies: 1, opponents: 2 });
  });

  it('ERR-77, E-240: a challenge trophy shows as it stands on the shelf, with its own drawing or the plain cup', () => {
    expect(row('TOP_SCORER').trophy).toBe(trophyOf('TOP_SCORER'));
    expect(row('TOP_SCORER').trophy).toBe(TROPHIES.TOP_SCORER);
    // What is not a challenge trophy has none, and neither has the banner of an opponent
    expect(row('PRACTICES').trophy).toBeNull();
    expect(rows().filter((r) => r.subject).every((r) => r.trophy === null)).toBe(true);
    // A trophy without a drawing of its own gets the plain cup
    const plain = rewardGroups(achievements(INFOS, [entry('DRIVER', { kind: 'HOLDER', trophy: true })]), [], null)[0].rows[0];
    expect(plain.trophy).toBe(CUP);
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

describe('A gadget per star and per beaten opponent (ERR-61, ERR-35)', () => {
  const a = (id: AchievementId) => CATALOGUE.find((c) => c.id === id)!;

  it('ERR-61: the overview says which star gives which gadget', () => {
    expect(row('PRACTICES').gadgets.map((g) => [g.item.id, g.star, g.note])).toEqual([
      ['TOWEL_1', 1, 'Hals, 1. Stern'],
      ['TOWEL_2', 2, 'Hals, 2. Stern'],
      ['TOWEL_3', 3, 'Hals, 3. Stern'],
    ]);
    // What comes beside the stars has no star
    expect(row('KILOMETRES').gadgets.map((g) => g.note)).toEqual(['Hintergrund', 'Freund, 1. Stern', 'Freund, 2. Stern']);
    expect(row('MVP').gadgets.map((g) => g.note)).toEqual(['Hand', 'Farbe, nur solange man den Titel hat']);
  });

  it('ERR-35: an opponent with a gadget has a row and a banner of its own, after the plain one', () => {
    const teams = [
      { team: 'Damen KF 1. Liga', opponents: [{ opponent: 'Wild Goose', title: 'Gansabhouet' }, { opponent: 'Red Devils March-Höfe' }] },
      { team: 'Damen KF 3. Liga II', opponents: [{ opponent: 'Wild Goose', title: 'Gans gerupft' }] },
    ];
    const beaten = rewardGroups(CATALOGUE, ENTRIES, 'FEMALE', teams)
      .flatMap((g) => g.rows)
      .filter((r) => r.a.id === 'BEATEN');
    expect(beaten.map((r) => r.key)).toEqual(['BEATEN', 'BEATEN-SUN_MASK', 'BEATEN-DEVIL_HORNS']);
    // The plain banner keeps the gadget of the opponents without one of their own (E-232)
    expect(beaten[0].gadgets.map((g) => [g.item.name, g.note])).toEqual([['Augenklappe', 'Gesicht, Sieg gegen einen Gegner ohne eigenes Gadget']]);
    expect(beaten[0].banner.icon).toBe('skull');
    // The banner of an opponent: the name the first team gave the win, its own icon, its gadget, its own comment
    const goose = beaten[1];
    expect(goose.banner.name).toBe('Gansabhouet');
    expect(goose.banner.icon).toBe('goose');
    expect(goose.otherNames).toEqual(['Gans gerupft']);
    expect(goose.how).toBe('Ein Spiel gegen Wild Goose gewonnen.');
    expect(goose.teams).toEqual(['Damen KF 1. Liga', 'Damen KF 3. Liga II']);
    expect(goose.gadgets.map((g) => [g.item.name, g.note])).toEqual([['Sonnenmaske', 'Gesicht, Sieg gegen Wild Goose']]);
    expect(goose.comment).toBe('BEATEN:Wild Goose');
    // Without a name of a team it is «<Gegner> besiegt»
    expect(beaten[2].banner.name).toBe('Red Devils March-Höfe besiegt');
    expect(beaten[2].banner.icon).toBe('trident');
    // An opponent that gives two gadgets is one row with both
    const two = rewardGroups(CATALOGUE, [...ENTRIES, gadget('SECRET_RECIPE', { achievement: 'BEATEN', subject: 'UH Appenzell II' }),
      gadget('APPENZELLER', { achievement: 'BEATEN', subject: 'UH Appenzell II' })], 'FEMALE').flatMap((g) => g.rows).filter((r) => r.subject === 'UH Appenzell II');
    expect(two.map((r) => [r.key, r.gadgets.map((g) => g.item.name)])).toEqual([['BEATEN-SECRET_RECIPE', ['Geheimrezept', 'Appenzeller']]]);
    // Without the settings of the teams the rows are there all the same
    expect(rows().filter((r) => r.subject).map((r) => r.banner.name)).toEqual(['Wild Goose besiegt', 'Red Devils March-Höfe besiegt']);
  });

  it('ERR-35: every gadget of an opponent has an icon for its banner; any other opponent keeps the plain one', () => {
    const gadgets = Object.keys({ ...OPPONENT_HATS, ...OPPONENT_GLASSES, ...OPPONENT_NECKS, ...OPPONENT_HANDS, ...OPPONENT_FRIENDS, ...OPPONENT_BACKGROUNDS });
    expect(Object.keys(OPPONENT_ICONS).sort()).toEqual(gadgets.sort());
    for (const icon of Object.values(OPPONENT_ICONS)) expect(GLYPHS[icon!], icon).toBeTruthy();
    expect(opponentIcon(a('BEATEN'), ' wild goose ')).toBe('goose');
    expect(opponentIcon(a('BEATEN'), 'UHC Musterdorf')).toBeUndefined();
    expect(opponentIcon(a('BEATEN'), undefined)).toBeUndefined();
  });

  it('ERR-61: a banner stands for the gadget of the last star she has, and says what the next one brings', () => {
    expect(gadgetsFor(a('PRACTICES'), 0)).toEqual(['TOWEL_1']);
    expect(gadgetsFor(a('PRACTICES'), 2)).toEqual(['TOWEL_2']);
    expect(gadgetsFor(a('KILOMETRES'), 2)).toEqual(['ROAD', 'CAR_FISH_2']);
    expect(nextStarGadget(a('PRACTICES'), 2)).toBe('TOWEL_3');
    expect(nextStarGadget(a('PRACTICES'), 3)).toBeNull();
    // Before the first star the banner shows the first gadget itself
    expect(nextStarGadget(a('PRACTICES'), 0)).toBeNull();
  });

  it('ERR-35: the banner of an opponent stands for the gadget of that opponent, without the eye patch (E-232)', () => {
    expect(gadgetsFor(a('BEATEN'), 0, 'Wild Goose')).toEqual(['SUN_MASK']);
    expect(gadgetsFor(a('BEATEN'), 0, ' wild goose ')).toEqual(['SUN_MASK']);
    expect(gadgetsFor(a('BEATEN'), 0, 'UHC Musterdorf')).toEqual(['EYE_PATCH']);
    expect(gadgetsFor(a('BEATEN'), 0)).toEqual(['EYE_PATCH']);
  });

  it('the settings sum up what an achievement gives in a line', () => {
    expect(gadgetSummary(a('DRIVER'))).toBe('');
    expect(gadgetSummary(a('PRACTICES'))).toBe('Handtuch ★ bis ★★★ (pro Stern eines, jedes grösser)');
    expect(gadgetSummary(a('KILOMETRES'))).toBe('Landstrasse, Autofisch ★ bis ★★ (pro Stern eines, jedes grösser)');
    expect(gadgetSummary(a('BEATEN'))).toBe('Augenklappe für die anderen Gegner, 2 für einzelne Gegner dieser Saison');
  });

  it('ERR-61: the wardrobe says which star a gadget waits for; the one of an opponent stays secret', () => {
    const wardrobe = { points: 0, spent: 0, balance: 0, shelf: {}, items: ENTRIES };
    const spot = (slot: string) => ({ id: slot, slot, name: slot }) as Parameters<typeof groups>[1];
    const locked = (slot: string) => groups(wardrobe, spot(slot), { look: {}, shelf: {} }, CATALOGUE, 'FEMALE').find((g) => g.id === 'locked')!.tiles;
    const towel = locked('NECK').find((t) => t.item.id === 'TOWEL_2')!;
    expect(towel.note).toBe('Hallenkilometer ★★');
    expect(towel.how).toBe('Gibt es für den 2. Stern von «Hallenkilometer»: ab 25 Trainings.');
    const mask = locked('GLASSES').find((t) => t.item.id === 'SUN_MASK')!;
    expect(mask.secret).toBe(true);
    expect(mask.note).toBe('Geheim');
  });

  it('ERR-61: a gadget of a star is named after its stars and is bigger than the one before', () => {
    for (const series of ['CONE_HAT', 'TOWEL', 'COFFEE', 'TACTICS_BOARD', 'HOBBY_HORSE', 'CAR_FISH'] as const) {
      for (let n = 1; n <= 5; n++) {
        const item = ITEMS[`${series}_${n}` as MascotItemId];
        expect(item.name, `${series} ${n}`).toMatch(new RegExp(` ★{${n}}$`));
        expect(item.shapes?.length, `${series} ${n}`).toBeGreaterThan(2);
      }
    }
    expect(ITEMS.SASH_3.shapes!.length).toBe(ITEMS.SASH_1.shapes!.length + 2);
    // What is held grows by its transform, the towel by a stripe per star
    expect(ITEMS.HOBBY_HORSE_1.t).toBe('scale(0.5)');
    expect(ITEMS.HOBBY_HORSE_4.t).toBe('scale(1.05)');
    // The fifth cone, tactics board and hobby horse have come alive: they are friends (E-227)
    for (const series of ['CONE_HAT', 'TACTICS_BOARD', 'HOBBY_HORSE'] as const) {
      expect(ITEMS[`${series}_4`].slot, series).not.toBe('FRIEND');
      expect(ITEMS[`${series}_5`].slot, series).toBe('FRIEND');
    }
    expect(ITEMS.COFFEE_5.slot).toBe('HAND');
    expect(ITEMS.TOWEL_4.shapes![2].d.split('M')).toHaveLength(5);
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
    for (const id of ['CONE_HAT_1', 'TACTICS_BOARD_1', 'BOSS_BADGE'] as const) {
      expect(ITEMS[id].shapes?.length, id).toBeGreaterThan(2);
    }
  });
});
