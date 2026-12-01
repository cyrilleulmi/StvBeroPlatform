import type { MascotItemId, MascotSlot, TrophyShelf } from '../api/types';
import { Art, Background, Board, Shape, Skin } from './mascot-art';
import { HANDS } from './mascot-hands';
import { levelLook, Look } from './mascot-levels';
import { BOARDS, DECOS } from './mascot-shelf';
import { BACKGROUNDS, SKINS } from './mascot-skins';
import { GLASSES, HATS, NECKS } from './mascot-wear';

/**
 * The gadgets of the mascot and of the shelf of trophies as the user interface shows them (ERR-60, ERR-61, ERR-65):
 * name and drawing. Where a gadget goes and how it is got, the backend says (`GET /api/achievements/mascot`).
 */
export interface Item extends Art {
  id: MascotItemId;
  slot: MascotSlot;
}

export { LEVEL_LOOKS, levelLook } from './mascot-levels';
export type { Look } from './mascot-levels';

/** A place of the mascot. Both hands take what is made for a hand. */
export type Place = keyof Look;

/** How the shelf of trophies is arranged: its board and a decoration at each end. The same as the API has it. */
export type Shelf = TrophyShelf;

/** Everything a person arranges: what her mascot wears and how her shelf stands. */
export interface Setup {
  look: Look;
  shelf: Shelf;
}

/** Somewhere a gadget goes: a place of the mascot or a place of the shelf. */
export interface Spot {
  id: string;
  slot: MascotSlot;
  name: string;
  /** The place of the mascot, or … */
  place?: Place;
  /** … the place of the shelf. */
  shelf?: keyof Shelf;
}

export const PLACES: { place: Place; slot: MascotSlot; name: string }[] = [
  { place: 'skin', slot: 'SKIN', name: 'Farbe' },
  { place: 'background', slot: 'BACKGROUND', name: 'Hintergrund' },
  { place: 'hat', slot: 'HAT', name: 'Hut' },
  { place: 'glasses', slot: 'GLASSES', name: 'Gesicht' },
  { place: 'neck', slot: 'NECK', name: 'Hals' },
  { place: 'left', slot: 'HAND', name: 'Linke Hand' },
  { place: 'right', slot: 'HAND', name: 'Rechte Hand' },
];

/** Every spot of the wardrobe: the places of the mascot, then the shelf (ERR-63, ERR-65). */
export const SPOTS: Spot[] = [
  ...PLACES.map((p) => ({ id: p.place, slot: p.slot, name: p.name, place: p.place })),
  { id: 'board', slot: 'SHELF', name: 'Regal', shelf: 'board' },
  { id: 'decoLeft', slot: 'DECO', name: 'Deko links', shelf: 'left' },
  { id: 'decoRight', slot: 'DECO', name: 'Deko rechts', shelf: 'right' },
];

/** What stands or is worn at a spot. */
export function at(setup: Setup, spot: Spot): MascotItemId | undefined {
  return spot.place ? setup.look[spot.place] : spot.shelf ? setup.shelf[spot.shelf] : undefined;
}

/** A setup with this gadget at a spot, or with the spot empty. */
export function put(setup: Setup, spot: Spot, id: MascotItemId | null): Setup {
  const value = id ?? undefined;
  if (spot.place) return { look: { ...setup.look, [spot.place]: value }, shelf: setup.shelf };
  return spot.shelf ? { look: setup.look, shelf: { ...setup.shelf, [spot.shelf]: value } } : setup;
}

function inSlot<T extends Record<string, Art>>(slot: MascotSlot, arts: T): { [K in keyof T]: Item } {
  const items = {} as { [K in keyof T]: Item };
  for (const id of Object.keys(arts) as (keyof T & string)[]) {
    items[id] = { ...arts[id], id: id as MascotItemId, slot };
  }
  return items;
}

/** Every gadget. Fails the build when the backend knows one the frontend has no drawing for. */
export const ITEMS: Record<MascotItemId, Item> = {
  ...inSlot('SKIN', SKINS),
  ...inSlot('BACKGROUND', BACKGROUNDS),
  ...inSlot('HAT', HATS),
  ...inSlot('GLASSES', GLASSES),
  ...inSlot('NECK', NECKS),
  ...inSlot('HAND', HANDS),
  ...inSlot('SHELF', BOARDS),
  ...inSlot('DECO', DECOS),
};

/** The board the shelf has without a choice. */
export const BASE_BOARD: MascotItemId = 'OAK';

/** The colours of the board of a shelf. */
export function boardOf(shelf: Shelf): Board {
  const item = shelf.board ? ITEMS[shelf.board] : undefined;
  return item?.board ?? ITEMS[BASE_BOARD].board!;
}

/** The drawing of what decorates an end of the shelf, or nothing. */
export function decoOf(id: MascotItemId | undefined): Shape[] {
  const item = id ? ITEMS[id] : undefined;
  return item?.slot === 'DECO' ? (item.shapes ?? []) : [];
}

/** The colour the mascot has without a choice. */
export const BASE_SKIN: MascotItemId = 'CORAL';

/** The names of the gadgets a level gives, e.g. for «Neu für Okti: Zylinder». */
export function levelGadgets(level: number): string[] {
  return Object.values(levelLook(level)).map((id) => ITEMS[id].name);
}

/** A gadget in a hand: its shapes and how they are moved relative to the hand. */
export interface Held {
  shapes: Shape[];
  t: string | null;
}

/** A look, ready to draw. */
export interface Dressed {
  skin: Skin;
  background: Background | null;
  hat: Shape[];
  glasses: Shape[];
  neck: Shape[];
  left: Held | null;
  right: Held | null;
}

function shapesOf(id: MascotItemId | undefined, slot: MascotSlot): Shape[] {
  const item = id ? ITEMS[id] : undefined;
  return item?.slot === slot ? (item.shapes ?? []) : [];
}

function heldIn(id: MascotItemId | undefined): Held | null {
  const item = id ? ITEMS[id] : undefined;
  return item?.slot === 'HAND' ? { shapes: item.shapes ?? [], t: item.t || null } : null;
}

/** Looks up the drawings of a look. A gadget in the wrong place, or one this version does not know, is left out. */
export function dress(look: Look): Dressed {
  const skin = look.skin ? ITEMS[look.skin] : undefined;
  const background = look.background ? ITEMS[look.background] : undefined;
  return {
    skin: skin?.skin ?? ITEMS[BASE_SKIN].skin!,
    background: background?.background ?? null,
    hat: shapesOf(look.hat, 'HAT'),
    glasses: shapesOf(look.glasses, 'GLASSES'),
    neck: shapesOf(look.neck, 'NECK'),
    left: heldIn(look.left),
    right: heldIn(look.right),
  };
}
