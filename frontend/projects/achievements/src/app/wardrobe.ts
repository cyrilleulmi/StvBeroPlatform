import type { MascotItemEntry, MascotWardrobe } from '@stv/api/types';
import { Achievement, form, Gender } from './catalogue';
import { at, baseOf, Item, ITEMS, Setup, Spot } from './mascot-items';
import { TEXTS } from './texts';

/** A gadget as the wardrobe shows it for one spot of the mascot or of the shelf (ERR-63, ERR-65). */
export interface Tile {
  item: Item;
  entry: MascotItemEntry;
  owned: boolean;
  /** It is worn or stands at this spot right now. */
  worn: boolean;
  /** Not to be shown yet: from a level never reached or from a secret achievement not found. */
  secret: boolean;
  /** The line under the name: the price, or what gives it. */
  note: string;
  /** How to get it, as a sentence; empty for what she has. */
  how: string;
}

export interface Group {
  id: 'mine' | 'shop' | 'locked';
  name: string;
  tiles: Tile[];
}

/**
 * What a spot holds without a choice: the coral colour, the oak board, the plain stick, the wiggle; else nothing.
 */
function base(spot: Spot): string | null {
  return baseOf(spot.slot);
}

/** Whether a spot can be empty: a colour, a board, the parts of the stick and the animation are only ever changed. */
export function canBeEmpty(spot: Spot): boolean {
  return base(spot) === null;
}

/** What gives a gadget: the line under its name, and a sentence. */
function source(entry: MascotItemEntry, catalogue: readonly Achievement[], gender: Gender, secret: boolean): [string, string] {
  const t = TEXTS.mascot;
  if (entry.source === 'SHOP') return [t.price(entry.price ?? 0), ''];
  if (entry.source === 'TITLE') return [t.whileTitle, t.titleHow];
  if (entry.source === 'LEVEL') return secret ? [t.secret, t.secretLevel] : [t.fromLevel(entry.level ?? 0), ''];
  const a = catalogue.find((c) => c.id === entry.achievement);
  if (secret || !a) return [t.secret, t.secretAchievement];
  const name = form(a.name, gender);
  // One of a star: it comes with that star, not with the first one (ERR-61)
  if (entry.star) return [t.star(name, entry.star), t.forStar(name, entry.star, `${a.stars[entry.star - 1] ?? ''} ${a.unit ?? ''}`.trim())];
  return [name, t.forAchievement(name, a.how)];
}

/**
 * The gadgets of a spot in three groups: what she has, what the shop sells, what is still to be earned. A gadget of
 * a level she never reached and one of a secret achievement she has not found stay secret (ERR-13, ERR-52). The
 * design of a title is hers only while she holds it (ERR-66).
 */
export function groups(
  wardrobe: MascotWardrobe,
  spot: Spot,
  setup: Setup,
  catalogue: readonly Achievement[],
  gender: Gender,
): Group[] {
  const standing = at(setup, spot) ?? base(spot);
  const tiles = wardrobe.items
    .filter((entry) => entry.slot === spot.slot && ITEMS[entry.item])
    .map((entry): Tile => {
      const a = catalogue.find((c) => c.id === entry.achievement);
      const secret = !entry.owned && (entry.source === 'LEVEL' || (entry.source === 'ACHIEVEMENT' && (!a || a.secret)));
      const [note, how] = entry.owned ? ['', ''] : source(entry, catalogue, gender, secret);
      return { item: ITEMS[entry.item], entry, owned: entry.owned, worn: standing === entry.item, secret, note, how };
    });
  const t = TEXTS.mascot.groups;
  const all: Group[] = [
    { id: 'mine', name: t.mine, tiles: tiles.filter((tile) => tile.owned) },
    { id: 'shop', name: t.shop, tiles: tiles.filter((tile) => !tile.owned && tile.entry.source === 'SHOP') },
    { id: 'locked', name: t.locked, tiles: tiles.filter((tile) => !tile.owned && tile.entry.source !== 'SHOP') },
  ];
  // What she has always shows: there the gadget of a spot is taken away again
  return all.filter((group) => group.id === 'mine' || group.tiles.length > 0);
}
