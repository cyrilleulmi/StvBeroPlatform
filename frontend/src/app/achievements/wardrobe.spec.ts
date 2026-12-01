import type { AchievementCatalogueEntry, MascotItemEntry, MascotItemId, MascotWardrobe } from '../api/types';
import { achievements } from './catalogue';
import { INFOS } from './catalogue-list';
import { c, el, heart, rc, shape, sparkle, star } from './mascot-art';
import { at, boardOf, decoOf, dress, ITEMS, levelGadgets, levelLook, LEVEL_LOOKS, PLACES, put, Setup, Spot, SPOTS } from './mascot-items';
import { wornLook } from './mascot-levels';
import { TROPHIES } from './mascot-shelf';
import { onShelf, shown } from './model';
import { LEVELS } from './series';
import { canBeEmpty, groups } from './wardrobe';

const CATALOGUE = achievements(
  INFOS,
  [
    { achievement: 'DRIVER', points: 10, item: 'TAXI_SIGN', secret: false },
    { achievement: 'SANTA', points: 25, item: 'SANTA_HAT', secret: true },
    { achievement: 'MVP', points: 50, item: 'TROPHY', secret: false },
    { achievement: 'TOP_SCORER', points: 50, item: 'GOLDEN_STICK', secret: false, trophy: true, kind: 'HOLDER' },
    { achievement: 'PENALTY_HOLDER', points: -20, item: 'HOURGLASS', secret: true, trophy: true, kind: 'HOLDER' },
  ].map(
    (e) =>
      ({
        scope: 'TEAM',
        kind: 'REPEAT',
        rarity: 'COMMON',
        looks: 1,
        stars: [],
        enabledByDefault: true,
        computed: true,
        trophy: false,
        ...e,
      }) as AchievementCatalogueEntry,
  ),
);

function entry(item: MascotItemId, over: Partial<MascotItemEntry>): MascotItemEntry {
  return { item, slot: ITEMS[item].slot, source: 'FREE', owned: false, ...over };
}

function spot(id: string): Spot {
  return SPOTS.find((s) => s.id === id)!;
}

function setup(look: Setup['look'] = {}, shelf: Setup['shelf'] = {}): Setup {
  return { look, shelf };
}

const WARDROBE: MascotWardrobe = {
  points: 120,
  spent: 100,
  balance: 20,
  shelf: {},
  items: [
    entry('CORAL', { owned: true }),
    entry('MINT', { source: 'SHOP', price: 60 }),
    entry('MVP_STAR', { source: 'TITLE', achievement: 'MVP' }),
    entry('SEEDLING', { source: 'LEVEL', level: 0, owned: true }),
    entry('TOP_HAT', { source: 'LEVEL', level: 9 }),
    entry('CAP', { source: 'SHOP', price: 100, owned: true }),
    entry('BEANIE', { source: 'SHOP', price: 100 }),
    entry('TAXI_SIGN', { source: 'ACHIEVEMENT', achievement: 'DRIVER' }),
    entry('SANTA_HAT', { source: 'ACHIEVEMENT', achievement: 'SANTA' }),
    entry('STICK', { source: 'ACHIEVEMENT', achievement: 'READY', owned: true }),
    entry('OAK', { owned: true }),
    entry('WALNUT', { source: 'SHOP', price: 50 }),
    entry('PLANT', { owned: true }),
    entry('CACTUS', { source: 'SHOP', price: 40 }),
  ],
};

describe('The gadgets of the mascot (ERR-60, ERR-61)', () => {
  it('every gadget has a name and a drawing that fits where it goes', () => {
    for (const item of Object.values(ITEMS)) {
      expect(item.name, item.id).toBeTruthy();
      if (item.slot === 'SKIN') expect(item.skin, item.id).toBeDefined();
      else if (item.slot === 'BACKGROUND') expect(item.background?.shapes.length, item.id).toBeGreaterThan(0);
      else expect(item.shapes?.length, item.id).toBeGreaterThan(0);
      if (item.slot === 'SHELF') expect(item.board, item.id).toBeDefined();
      for (const s of [...(item.shapes ?? []), ...(item.skin?.pattern ?? []), ...(item.background?.shapes ?? [])]) {
        // A path that begins with a move and has a colour: nothing was lost on the way from text to shape
        expect(s.d, item.id).toMatch(/^M-?[\d.]/);
        expect(s.f ?? s.s, item.id).toMatch(/^(#[0-9a-f]{6,8}|var\(--skin\))$/);
        expect(s.d, item.id).not.toContain('NaN');
      }
    }
    const names = Object.values(ITEMS).map((item) => item.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('a shape is read from one line of text', () => {
    expect(shape('o #ffd43b M1 2h3z')).toEqual({ d: 'M1 2h3z', f: '#ffd43b', o: true });
    expect(shape('f #fff000 M1 2h3z | op=0.5 | fx=glow')).toEqual({ d: 'M1 2h3z', f: '#fff000', op: 0.5, fx: 'glow' });
    expect(shape('l2.5 #212529 M0 0L4 4 | dash=1 4 | t=rotate(-18)')).toEqual({
      d: 'M0 0L4 4',
      s: '#212529',
      w: 2.5,
      dash: '1 4',
      t: 'rotate(-18)',
    });
    expect(shape('b3 #ffffff47 #3b1a12 M0 0h1 | fx=spin | at=60px 0px')).toEqual({
      d: 'M0 0h1',
      f: '#ffffff47',
      s: '#3b1a12',
      w: 3,
      fx: 'spin',
      at: '60px 0px',
    });
    expect(c(10, 10, 4)).toBe(el(10, 10, 4, 4));
    expect(rc(0, 0, 4, 2)).toBe('M0 0h4v2h-4z');
    expect(rc(0, 0, 10, 6, 2)).toContain('a2 2 0 0 1');
    expect(star(0, 0, 10).split('L')).toHaveLength(10);
    expect(sparkle(0, 0, 10).split('L')).toHaveLength(8);
    expect(heart(10, 10, 5)).toMatch(/^M10 14\.5C/);
  });

  it('ERR-13: every level of the series has a look of the gadgets it gives, the long steps a design', () => {
    expect(LEVEL_LOOKS).toHaveLength(LEVELS.length);
    LEVEL_LOOKS.forEach((look, level) => {
      expect(Object.keys(look).length, `level ${level}`).toBeGreaterThan(0);
      for (const [place, id] of Object.entries(look)) {
        expect(ITEMS[id].slot, id).toBe(PLACES.find((p) => p.place === place)?.slot);
      }
      expect(look.skin !== undefined, `level ${level}`).toBe(LEVELS[level].step >= 10);
    });
    expect(levelLook(9)).toEqual({ hat: 'TOP_HAT' });
    expect(levelLook(99)).toBe(LEVEL_LOOKS[18]);
    expect(levelLook(null)).toEqual({});
    expect(levelGadgets(10)).toEqual(['Vergoldet', 'Monokel', 'Fliege']);
  });

  it('a look is dressed from its drawings; what does not fit is left out', () => {
    const plain = dress({});
    expect(plain.skin.skin).toBe('#ff7a59');
    expect(plain.background).toBeNull();
    expect(plain.hat).toEqual([]);
    expect(plain.left).toBeNull();
    const dressed = dress({ skin: 'MINT', background: 'OCEAN', hat: 'CAP', left: 'LOLLIPOP', right: 'PENCIL' });
    expect(dressed.skin.skin).toBe('#63d9b0');
    expect(dressed.background?.fill).toContain('linear-gradient');
    expect(dressed.hat.length).toBeGreaterThan(0);
    expect(dressed.left?.t).toBeNull();
    expect(dressed.right?.t).toContain('rotate');
    // A hat is no glasses, a hand holds only what is made for it, and the mascot wears nothing of the shelf
    expect(dress({ glasses: 'CAP', left: 'CAP', hat: 'PLANT' })).toMatchObject({ glasses: [], left: null, hat: [] });
  });

  it('ERR-66: what the mascot wears by itself lies over what she picked', () => {
    expect(wornLook(null, {}, 3)).toBeNull();
    expect(wornLook({ hat: 'CAP', skin: 'MINT' }, {}, 3)).toEqual({ hat: 'CAP', skin: 'MINT' });
    // The MVP keeps her hat and gets the star; when the title moves on, her own colour is back
    expect(wornLook({ hat: 'CAP', skin: 'MINT' }, { skin: 'MVP_STAR' }, 3)).toEqual({ hat: 'CAP', skin: 'MVP_STAR' });
    // Without a look of her own the level decides the rest
    expect(wornLook(null, { skin: 'MVP_STAR' }, 9)).toEqual({ hat: 'TOP_HAT', skin: 'MVP_STAR' });
    expect(wornLook(null, { skin: 'MVP_STAR' }, 10)).toEqual({ skin: 'MVP_STAR', glasses: 'MONOCLE', neck: 'BOW_TIE' });
  });
});

describe('The shelf of trophies (ERR-64, ERR-65)', () => {
  it('the challenge trophies stand on the shelf, and a secret one she never had does not show', () => {
    const mvp = shown(CATALOGUE.find((a) => a.id === 'MVP')!, undefined, { count: 2, holding: true }, null);
    const scorer = shown(CATALOGUE.find((a) => a.id === 'TOP_SCORER')!, undefined, { count: 1, holding: true, fresh: 1 }, null);
    const penalty = shown(CATALOGUE.find((a) => a.id === 'PENALTY_HOLDER')!, undefined, undefined, null);
    const driver = shown(CATALOGUE.find((a) => a.id === 'DRIVER')!, undefined, { count: 1 }, null);
    // The MVP holds her title, but it hangs as a banner that counts
    expect(mvp.held).toBe(true);
    expect(mvp.badge).toBe('×2');
    expect(scorer.held).toBe(true);
    expect(scorer.fresh).toBe(1);
    expect(driver.held).toBe(false);
    expect(onShelf([driver, mvp, scorer, penalty]).map((s) => s.a.id)).toEqual(['TOP_SCORER']);
    for (const s of onShelf([scorer])) expect(TROPHIES[s.a.id]?.length).toBeGreaterThan(0);
  });

  it('has the oak board and nothing at its ends until she arranges it', () => {
    expect(boardOf({})).toEqual(ITEMS.OAK.board);
    expect(boardOf({ board: 'WALNUT' })).toEqual({ wood: '#7a4a2a', shade: '#4f2e18' });
    // What is no board is no board
    expect(boardOf({ board: 'PLANT' })).toEqual(ITEMS.OAK.board);
    expect(decoOf(undefined)).toEqual([]);
    expect(decoOf('PLANT').length).toBeGreaterThan(0);
    expect(decoOf('CAP')).toEqual([]);
  });
});

describe('The wardrobe (ERR-63)', () => {
  it('shows the gadgets of a spot: hers, the shop, and what is still to be earned', () => {
    const [mine, shop, locked] = groups(WARDROBE, spot('hat'), setup({ hat: 'CAP', skin: 'MINT' }), CATALOGUE, null);
    expect(mine.tiles.map((t) => t.item.id)).toEqual(['SEEDLING', 'CAP']);
    expect(mine.tiles.map((t) => t.worn)).toEqual([false, true]);
    expect(shop.tiles.map((t) => [t.item.id, t.note])).toEqual([['BEANIE', '100 Punkte']]);
    expect(locked.tiles.map((t) => [t.item.id, t.secret, t.note])).toEqual([
      // A level never reached and a secret achievement not found say nothing
      ['TOP_HAT', true, 'Geheim'],
      ['TAXI_SIGN', false, 'Taxi Bero'],
      ['SANTA_HAT', true, 'Geheim'],
    ]);
    expect(locked.tiles[1].how).toBe('Gibt es für «Taxi Bero»: Das Team an einen Spieltag gefahren.');
    expect(locked.tiles[0].how).toBe('Geheim. Das wartet weiter oben in der Serie.');
  });

  it('both hands take what is made for a hand, and the colour without a choice is the coral one', () => {
    const left = groups(WARDROBE, spot('left'), setup({ right: 'STICK' }), CATALOGUE, null);
    expect(left.map((g) => g.id)).toEqual(['mine']);
    expect(left[0].tiles.map((t) => [t.item.id, t.worn])).toEqual([['STICK', false]]);
    expect(groups(WARDROBE, spot('right'), setup({ right: 'STICK' }), CATALOGUE, null)[0].tiles[0].worn).toBe(true);
    const skins = groups(WARDROBE, spot('skin'), setup(), CATALOGUE, null);
    expect(skins[0].tiles.map((t) => [t.item.id, t.worn])).toEqual([['CORAL', true]]);
    // The design of the MVP is nothing to buy and no secret: it comes with the title and goes with it
    expect(skins[2].tiles.map((t) => [t.item.id, t.secret, t.note])).toEqual([['MVP_STAR', false, 'Nur solange du MVP bist']]);
    // A spot without a gadget of hers still shows, to take things away
    expect(groups(WARDROBE, spot('neck'), setup(), CATALOGUE, null).map((g) => [g.id, g.tiles.length])).toEqual([['mine', 0]]);
  });

  it('ERR-65: the shelf has a board and a spot at each end', () => {
    const boards = groups(WARDROBE, spot('board'), setup(), CATALOGUE, null);
    expect(boards[0].tiles.map((t) => [t.item.id, t.worn])).toEqual([['OAK', true]]);
    expect(boards[1].tiles.map((t) => [t.item.id, t.note])).toEqual([['WALNUT', '50 Punkte']]);
    const right = groups(WARDROBE, spot('decoRight'), setup({}, { left: 'PLANT' }), CATALOGUE, null);
    expect(right[0].tiles.map((t) => [t.item.id, t.worn])).toEqual([['PLANT', false]]);
    expect(groups(WARDROBE, spot('decoLeft'), setup({}, { left: 'PLANT' }), CATALOGUE, null)[0].tiles[0].worn).toBe(true);
    // A colour and a board are only changed, everything else can be taken away
    expect(SPOTS.filter((s) => !canBeEmpty(s)).map((s) => s.id)).toEqual(['skin', 'board']);
  });

  it('a gadget is put at a spot or taken away, on the mascot or on the shelf', () => {
    const start = setup({ hat: 'CAP' }, { left: 'PLANT' });
    expect(put(start, spot('left'), 'STICK')).toEqual({ look: { hat: 'CAP', left: 'STICK' }, shelf: { left: 'PLANT' } });
    expect(put(start, spot('decoRight'), 'CACTUS')).toEqual({ look: { hat: 'CAP' }, shelf: { left: 'PLANT', right: 'CACTUS' } });
    expect(JSON.stringify(put(start, spot('hat'), null).look)).toBe('{}');
    expect(JSON.stringify(put(start, spot('decoLeft'), null).shelf)).toBe('{}');
    expect(at(start, spot('hat'))).toBe('CAP');
    expect(at(start, spot('decoLeft'))).toBe('PLANT');
    expect(at(start, spot('board'))).toBeUndefined();
  });
});
