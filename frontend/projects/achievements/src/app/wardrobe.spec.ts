import type { AchievementCatalogueEntry, MascotItemEntry, MascotItemId, MascotWardrobe } from '@stv/api/types';
import { achievements } from './catalogue';
import { INFOS } from './catalogue-list';
import { c, el, heart, rc, Shape, shape, sparkle, star } from './mascot-art';
import { at, boardOf, dress, ITEMS, levelGadgets, levelLook, LEVEL_LOOKS, PLACES, put, Setup, Spot, SPOTS } from './mascot-items';
import { wornLook } from './mascot-levels';
import { CUP, TROPHIES, trophyOf } from './mascot-shelf';
import { STICK_HAND, STICK_TOP } from './mascot-stick';
import { byState, onShelf, shelfCount, shown } from './model';
import { LEVELS } from './series';
import { canBeEmpty, groups } from './wardrobe';

const CATALOGUE = achievements(
  INFOS,
  [
    { achievement: 'DRIVER', points: 10, items: [{ item: 'TAXI_SIGN' }], secret: false },
    { achievement: 'SANTA', points: 25, items: [{ item: 'SANTA_HAT' }], secret: true },
    { achievement: 'MVP', points: 50, items: [{ item: 'TROPHY' }, { item: 'STAR_RAIN' }], secret: false },
    { achievement: 'TOP_SCORER', points: 50, items: [{ item: 'GOLDEN_BLADE' }, { item: 'SLAPSHOT' }], secret: false, trophy: true, kind: 'HOLDER' },
    { achievement: 'GOAL_RECORD', points: 100, items: [{ item: 'ARCHER_HAT' }], secret: true, trophy: true, kind: 'HOLDER' },
  ].map(
    (e) =>
      ({
        scope: 'TEAM',
        kind: 'REPEAT',
        rarity: 'COMMON',
        looks: 1,
        stars: [],
        starRarities: [],
        starPoints: [],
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
    entry('PENCIL', { source: 'LEVEL', level: 1, owned: true }),
    entry('CLASSIC_BLADE', { owned: true }),
    entry('GOLDEN_BLADE', { source: 'ACHIEVEMENT', achievement: 'TOP_SCORER' }),
    entry('CLASSIC_GRIP', { owned: true }),
    entry('FEATHER', { source: 'SHOP', price: 10 }),
    entry('GUPPY', { source: 'SHOP', price: 300 }),
    entry('WIGGLE', { owned: true }),
    entry('HOP', { source: 'SHOP', price: 200, owned: true }),
    entry('OAK', { owned: true }),
    entry('WALNUT', { source: 'SHOP', price: 50 }),
  ],
};

/** Whether a gadget has what its place draws: a design, a background, a board, a way to move, or shapes. */
function hasArt(item: (typeof ITEMS)[MascotItemId]): boolean {
  if (item.slot === 'SKIN') return item.skin !== undefined;
  if (item.slot === 'BACKGROUND') return (item.background?.shapes.length ?? 0) > 0;
  if (item.slot === 'ANIMATION') return (item.move?.ms ?? 0) > 0;
  if (item.slot === 'SHELF' && !item.board) return false;
  // A friend swims at the side, or shows behind the octopus, or both
  return (item.shapes?.length ?? 0) + (item.back?.length ?? 0) > 0;
}

/** Every shape a gadget draws, wherever. */
function shapesOf(item: (typeof ITEMS)[MascotItemId]) {
  const flying = (item.move?.parts ?? []).flatMap((parts) => parts.shapes);
  return [...(item.shapes ?? []), ...(item.back ?? []), ...flying, ...(item.skin?.pattern ?? []), ...(item.skin?.back ?? []), ...(item.background?.shapes ?? [])];
}

describe('The gadgets of the mascot (ERR-60, ERR-61)', () => {
  it('every gadget has a name and a drawing that fits where it goes', () => {
    for (const item of Object.values(ITEMS)) {
      expect(item.name, item.id).toBeTruthy();
      expect(hasArt(item), item.id).toBe(true);
      const drawn = shapesOf(item);
      for (const s of drawn) {
        // A path that begins with a move and has a colour: nothing was lost on the way from text to shape
        expect(s.d, item.id).toMatch(/^M-?[\d.]/);
        expect(s.f ?? s.s, item.id).toMatch(/^(#[0-9a-f]{6,8}|var\(--skin\))$/);
        expect(s.d, item.id).not.toContain('NaN');
      }
    }
    const names = Object.values(ITEMS).map((item) => item.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('a shape moves in a way the stylesheet knows, around a point if it turns, and never against its own transform', () => {
    // What mascot-fx.css has a rule for
    const known = ['glow', 'spin', 'turn', 'sway', 'nod', 'bob', 'float', 'rise', 'fall', 'frame'];
    const turning = ['spin', 'turn', 'sway', 'nod'];
    const drawings: [string, Shape[]][] = [
      ...Object.values(ITEMS).map((item): [string, Shape[]] => [item.id, shapesOf(item)]),
      ...Object.entries(TROPHIES).map(([id, shapes]): [string, Shape[]] => [`trophy ${id}`, shapes]),
      ['cup', CUP],
    ];
    let moving = 0;
    for (const [id, shapes] of drawings) {
      for (const s of shapes) {
        if (s.fx === undefined) continue;
        moving++;
        expect(known, id).toContain(s.fx);
        // Without a point to turn around it would turn around the corner of the canvas
        if (turning.includes(s.fx)) expect(s.at, id).toMatch(/^-?[\d.]+px -?[\d.]+px$/);
        // A movement replaces the transform a shape has of its own: such a shape may only glow
        if (s.t !== undefined) expect(s.fx, id).toBe('glow');
      }
    }
    expect(moving).toBeGreaterThan(150);
    // What stands on the shelf moves too (ERR-65): what a look brings to its ends, and every trophy
    const bringing = Object.values(ITEMS).filter((item) => item.board?.left);
    expect(bringing.map((item) => item.id)).toEqual(['JUNGLE_BOARD', 'GLASS_BOARD', 'LAVA_BOARD', 'GOLD_BOARD']);
    for (const item of bringing) {
      expect(item.board!.left!.some((s) => s.fx), item.id).toBe(true);
      expect(item.board!.right!.some((s) => s.fx), item.id).toBe(true);
    }
    expect(Object.values(TROPHIES).every((shapes) => shapes.some((s) => s.fx))).toBe(true);
    expect(CUP.some((s) => s.fx)).toBe(true);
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
    expect(shape('f #ffffff M1 2h3z | fx=fall | wait=-0.55')).toEqual({ d: 'M1 2h3z', f: '#ffffff', fx: 'fall', wait: -0.55 });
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
      for (const { place, slot } of PLACES) {
        const id = look[place];
        if (id) expect(ITEMS[id].slot, id).toBe(slot);
      }
      expect(look.skin !== undefined, `level ${level}`).toBe(LEVELS[level].step >= 10);
    });
    expect(levelLook(9)).toEqual({ hat: 'TOP_HAT' });
    expect(levelLook(99)).toBe(LEVEL_LOOKS[18]);
    expect(levelLook(null)).toEqual({});
    expect(levelGadgets(10)).toEqual(['Vergoldet', 'Monokel', 'Fliege', 'Goldfisch']);
    // ERR-70: the high levels bring a fishy friend, the top also an animation of its own
    expect(LEVEL_LOOKS.filter((look) => look.friend).length).toBeGreaterThan(5);
    expect(levelLook(18).animation).toBe('SUPERNOVA');
    expect(LEVEL_LOOKS.every((look) => look.stick === undefined)).toBe(true);
  });

  it('a look is dressed from its drawings; what does not fit is left out', () => {
    const plain = dress({});
    expect(plain.skin.skin).toBe('#ff7a59');
    expect(plain.background).toBeNull();
    expect(plain.hat).toEqual([]);
    expect(plain.hand).toBeNull();
    const dressed = dress({ skin: 'MINT', background: 'OCEAN', hat: 'CAP', hand: 'PENCIL' });
    expect(dressed.skin.skin).toBe('#63d9b0');
    expect(dressed.background?.fill).toContain('linear-gradient');
    expect(dressed.hat.length).toBeGreaterThan(0);
    expect(dressed.hand?.t).toContain('rotate');
    expect(dress({ hand: 'LOLLIPOP' }).hand?.t).toBeNull();
    // A hat is no glasses, a hand holds only what is made for it, and the mascot wears nothing of the shelf
    expect(dress({ glasses: 'CAP', hand: 'CAP', hat: 'WALNUT' })).toMatchObject({ glasses: [], hand: null, hat: [] });
  });

  it('ERR-69: it holds the stick outwards: the shaft leans out to the floor, the blade points away from it', () => {
    // Drawn for the left side of the picture: the hand that grips is further out than the upper end, and below it
    expect(STICK_HAND.x).toBeLessThan(STICK_TOP.x);
    expect(STICK_HAND.y).toBeGreaterThan(STICK_TOP.y);
    // The upper end stays clear of the head, whose edge is at 22
    expect(STICK_TOP.x).toBeLessThan(26);
    // Every blade and every shaft is the measured one turned round
    for (const item of Object.values(ITEMS)) {
      if (item.slot === 'BLADE' || item.slot === 'GRIP') {
        expect((item.shapes ?? []).every((s) => s.t?.includes('scale(-1 1)')), item.id).toBe(true);
      }
    }
  });

  it('ERR-69 to ERR-71: it always holds a stick, on one side; a friend and an animation come on top', () => {
    const plain = dress({});
    // Without a choice: the plain stick on the right of the picture, no friend, the wiggle
    expect(plain.stickRight).toBe(true);
    expect(plain.blade).toEqual(ITEMS.CLASSIC_BLADE.shapes);
    expect(plain.grip).toEqual(ITEMS.CLASSIC_GRIP.shapes);
    expect(plain.topper).toEqual([]);
    expect(plain.friend).toBeNull();
    expect(plain.move.css).toBe('wiggle');
    const dressed = dress({ stick: 'LEFT', blade: 'GOLDEN_BLADE', grip: 'CANDY_GRIP', topper: 'FEATHER', friend: 'GUPPY', animation: 'SLAPSHOT' });
    expect(dressed.stickRight).toBe(false);
    expect(dressed.blade).toEqual(ITEMS.GOLDEN_BLADE.shapes);
    expect(dressed.grip).toEqual(ITEMS.CANDY_GRIP.shapes);
    expect(dressed.topper.length).toBeGreaterThan(0);
    expect(dressed.friend?.shapes.length).toBeGreaterThan(0);
    expect(dressed.move).toMatchObject({ css: 'shot', parts: [{ kind: 'shot' }] });
    // A big friend shows behind the octopus
    expect(dress({ friend: 'SPACE_WHALE' }).friend?.back.length).toBeGreaterThan(0);
    // A part in the wrong place is the plain one again
    expect(dress({ blade: 'CANDY_GRIP', friend: 'CAP', animation: 'CAP' })).toMatchObject({
      blade: ITEMS.CLASSIC_BLADE.shapes,
      friend: null,
      move: { css: 'wiggle' },
    });
    // Every animation names a way to move that the stylesheet knows
    const known = ['wiggle', 'hop', 'pirouette', 'ola', 'swoon', 'hide', 'somersault', 'disco', 'cheer', 'shot', 'shots', 'dash', 'rocket', 'ticktock', 'nova', 'shrug'];
    for (const item of Object.values(ITEMS)) {
      if (item.slot === 'ANIMATION') expect(known, item.id).toContain(item.move?.css);
    }
  });

  it('ERR-66: what the mascot wears by itself lies over what she picked', () => {
    expect(wornLook(null, {}, 3)).toBeNull();
    expect(wornLook({ hat: 'CAP', skin: 'MINT' }, {}, 3)).toEqual({ hat: 'CAP', skin: 'MINT' });
    // The MVP keeps her hat and gets the star; when the title moves on, her own colour is back
    expect(wornLook({ hat: 'CAP', skin: 'MINT' }, { skin: 'MVP_STAR' }, 3)).toEqual({ hat: 'CAP', skin: 'MVP_STAR' });
    // Without a look of her own the level decides the rest
    expect(wornLook(null, { skin: 'MVP_STAR' }, 9)).toEqual({ hat: 'TOP_HAT', skin: 'MVP_STAR' });
    expect(wornLook(null, { skin: 'MVP_STAR' }, 10)).toEqual({ skin: 'MVP_STAR', glasses: 'MONOCLE', neck: 'BOW_TIE', friend: 'GOLDFISH' });
  });
});

describe('The shelf of trophies (ERR-64, ERR-65)', () => {
  it('the challenge trophies stand on the shelf, and a secret one she never had does not show', () => {
    const mvp = shown(CATALOGUE.find((a) => a.id === 'MVP')!, undefined, { count: 2, holding: true }, null);
    const scorer = shown(CATALOGUE.find((a) => a.id === 'TOP_SCORER')!, undefined, { count: 1, holding: true, fresh: 1 }, null);
    const record = shown(CATALOGUE.find((a) => a.id === 'GOAL_RECORD')!, undefined, undefined, null);
    const driver = shown(CATALOGUE.find((a) => a.id === 'DRIVER')!, undefined, { count: 1 }, null);
    // The MVP holds her title, but it hangs as a banner that counts
    expect(mvp.held).toBe(true);
    expect(mvp.badge).toBe('×2');
    expect(scorer.held).toBe(true);
    expect(scorer.fresh).toBe(1);
    expect(driver.held).toBe(false);
    expect(onShelf([driver, mvp, scorer, record]).map((s) => s.a.id)).toEqual(['TOP_SCORER']);
    for (const s of onShelf([scorer])) expect(TROPHIES[s.a.id]?.length).toBeGreaterThan(0);
  });

  it('ERR-65, E-242: the shelf is plain oak until she picks a look; the dear looks bring what stands at the ends', () => {
    expect(boardOf({})).toEqual(ITEMS.OAK.board);
    expect(boardOf({ board: 'WALNUT' })).toEqual({ wood: '#7a4a2a', shade: '#4f2e18' });
    // What is no look of the shelf is none
    expect(boardOf({ board: 'CAP' })).toEqual(ITEMS.OAK.board);
    // The cheap looks are the plain wood
    for (const plain of ['OAK', 'WALNUT', 'WHITE_BOARD', 'ROSE_BOARD'] as const) {
      expect(ITEMS[plain].board!.left, plain).toBeUndefined();
      expect(ITEMS[plain].board!.right, plain).toBeUndefined();
    }
    // The two lamps of the lounge do not move in step
    const lounge = boardOf({ board: 'LAVA_BOARD' });
    expect(lounge.shine).toBe(true);
    expect(lounge.left!.filter((s) => s.fx === 'float').map((s) => s.wait)).not.toEqual(lounge.right!.filter((s) => s.fx === 'float').map((s) => s.wait));
    // On the picture of its look an ornament is small and stands still
    expect(ITEMS.JUNGLE_BOARD.shapes!.filter((s) => s.t).every((s) => s.fx === undefined)).toBe(true);
    expect(ITEMS.OAK.shapes!.some((s) => s.t)).toBe(false);
  });
});

describe('The shelf of trophies (ERR-72)', () => {
  const trophy = (id: 'TOP_SCORER' | 'GOAL_RECORD', earned?: { count: number; holding?: boolean }) =>
    shown(CATALOGUE.find((x) => x.id === id)!, { look: 0 }, earned ? { achievement: id, fresh: 0, ...earned } : undefined, null);

  it('a trophy without a drawing of its own stands there as the plain cup', () => {
    expect(trophyOf('TOP_SCORER')).toBe(TROPHIES.TOP_SCORER);
    // No challenge trophy today, so no drawing: what a new one looks like until it has one
    expect(TROPHIES.WEEK_DONE).toBeUndefined();
    expect(trophyOf('WEEK_DONE')).toBe(CUP);
    expect(CUP.length).toBeGreaterThan(0);
  });

  it('what she holds stands first, then what she held before, then what she never had', () => {
    const never = trophy('TOP_SCORER');
    const had = trophy('GOAL_RECORD', { count: 2 });
    const held = trophy('TOP_SCORER', { count: 1, holding: true });
    expect(byState([never, had, held])).toEqual([held, had, never]);
    // Among equals the order of the catalogue stays
    expect(byState([never, never])).toEqual([never, never]);
    expect(shelfCount([never, had, held])).toEqual({ held: 1, had: 2, all: 3 });
    expect(shelfCount([])).toEqual({ held: 0, had: 0, all: 0 });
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

  it('the free hand takes what is made for a hand, and what is never missing shows as picked', () => {
    const hand = groups(WARDROBE, spot('hand'), setup(), CATALOGUE, null);
    expect(hand.map((g) => g.id)).toEqual(['mine']);
    expect(hand[0].tiles.map((t) => [t.item.id, t.worn])).toEqual([['PENCIL', false]]);
    expect(groups(WARDROBE, spot('hand'), setup({ hand: 'PENCIL' }), CATALOGUE, null)[0].tiles[0].worn).toBe(true);
    // ERR-69: the plain blade is on the stick until another one is picked
    const blades = groups(WARDROBE, spot('blade'), setup(), CATALOGUE, null);
    expect(blades[0].tiles.map((t) => [t.item.id, t.worn])).toEqual([['CLASSIC_BLADE', true]]);
    expect(blades[1].tiles.map((t) => [t.item.id, t.note])).toEqual([['GOLDEN_BLADE', 'Torfabrik']]);
    expect(groups(WARDROBE, spot('topper'), setup(), CATALOGUE, null).map((g) => [g.id, g.tiles.length])).toEqual([['mine', 0], ['shop', 1]]);
    // ERR-70, ERR-71: a friend has to be got, an animation is always there
    expect(groups(WARDROBE, spot('friend'), setup(), CATALOGUE, null)[1].tiles.map((t) => [t.item.id, t.note])).toEqual([['GUPPY', '300 Punkte']]);
    const moves = groups(WARDROBE, spot('animation'), setup({ animation: 'HOP' }), CATALOGUE, null);
    expect(moves[0].tiles.map((t) => [t.item.id, t.worn])).toEqual([['WIGGLE', false], ['HOP', true]]);
    const skins = groups(WARDROBE, spot('skin'), setup(), CATALOGUE, null);
    expect(skins[0].tiles.map((t) => [t.item.id, t.worn])).toEqual([['CORAL', true]]);
    // The design of the MVP is nothing to buy and no secret: it comes with the title and goes with it
    expect(skins[2].tiles.map((t) => [t.item.id, t.secret, t.note])).toEqual([['MVP_STAR', false, 'Nur solange du MVP bist']]);
    // A spot without a gadget of hers still shows, to take things away
    expect(groups(WARDROBE, spot('neck'), setup(), CATALOGUE, null).map((g) => [g.id, g.tiles.length])).toEqual([['mine', 0]]);
  });

  it('ERR-65: the shelf has one spot, its look', () => {
    const boards = groups(WARDROBE, spot('board'), setup(), CATALOGUE, null);
    expect(boards[0].tiles.map((t) => [t.item.id, t.worn])).toEqual([['OAK', true]]);
    expect(boards[1].tiles.map((t) => [t.item.id, t.note])).toEqual([['WALNUT', '50 Punkte']]);
    expect(SPOTS.filter((s) => s.shelf).map((s) => s.id)).toEqual(['board']);
    // A colour and a board are only changed, everything else can be taken away
    expect(SPOTS.filter((s) => !canBeEmpty(s)).map((s) => s.id)).toEqual(['skin', 'blade', 'grip', 'animation', 'board']);
  });

  it('a gadget is put at a spot or taken away, on the mascot or on the shelf', () => {
    const start = setup({ hat: 'CAP' }, { board: 'WALNUT' });
    expect(put(start, spot('hand'), 'PENCIL')).toEqual({ look: { hat: 'CAP', hand: 'PENCIL' }, shelf: { board: 'WALNUT' } });
    expect(put(setup({ stick: 'LEFT' }), spot('friend'), 'GUPPY').look).toEqual({ stick: 'LEFT', friend: 'GUPPY' });
    expect(put(start, spot('board'), 'OAK')).toEqual({ look: { hat: 'CAP' }, shelf: { board: 'OAK' } });
    expect(JSON.stringify(put(start, spot('hat'), null).look)).toBe('{}');
    expect(JSON.stringify(put(start, spot('board'), null).shelf)).toBe('{}');
    expect(at(start, spot('hat'))).toBe('CAP');
    expect(at(start, spot('board'))).toBe('WALNUT');
    expect(at(setup(), spot('board'))).toBeUndefined();
  });
});
