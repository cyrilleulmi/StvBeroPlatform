import type { MascotItemId, MascotSlot, TrophyShelf } from '@stv/api/types';
import { Art, Background, Board, Move, Shape, Skin } from './mascot-art';
import { FRIENDS } from './mascot-friends';
import { HANDS } from './mascot-hands';
import { levelLook, Look } from './mascot-levels';
import { BASE_MOVE, MOVES } from './mascot-moves';
import { OPPONENT_BACKGROUNDS, OPPONENT_FRIENDS, OPPONENT_GLASSES, OPPONENT_HANDS, OPPONENT_HATS, OPPONENT_NECKS } from './mascot-opponents';
import {
  SECOND_WIN_BACKGROUNDS,
  SECOND_WIN_FRIENDS,
  SECOND_WIN_GLASSES,
  SECOND_WIN_HANDS,
  SECOND_WIN_HATS,
  SECOND_WIN_NECKS,
  SECOND_WIN_TOPPERS,
} from './mascot-opponents-second';
import { BOARDS } from './mascot-shelf';
import { BACKGROUNDS, SKINS } from './mascot-skins';
import { STAR_FRIENDS, STAR_HANDS, STAR_HATS, STAR_NECKS } from './mascot-stars';
import { BLADES, GRIPS, TOPPERS } from './mascot-stick';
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

/** A place of the mascot that takes a gadget. */
export type Place = Exclude<keyof Look, 'stick'>;

/** The side of the picture on which the mascot holds its stick (ERR-69). */
export type Side = NonNullable<Look['stick']>;

/** Where the stick is without a choice. */
export const BASE_SIDE: Side = 'RIGHT';

/** How the shelf of trophies looks: its board, which brings what stands at its ends. The same as the API has it. */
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
  { place: 'hand', slot: 'HAND', name: 'Hand' },
  { place: 'blade', slot: 'BLADE', name: 'Schaufel' },
  { place: 'grip', slot: 'GRIP', name: 'Stock' },
  { place: 'topper', slot: 'TOPPER', name: 'Stockende' },
  { place: 'friend', slot: 'FRIEND', name: 'Freund' },
  { place: 'animation', slot: 'ANIMATION', name: 'Animation' },
];

/** Every spot of the wardrobe: the places of the mascot, then the shelf (ERR-63, ERR-65). */
export const SPOTS: Spot[] = [
  ...PLACES.map((p) => ({ id: p.place, slot: p.slot, name: p.name, place: p.place })),
  { id: 'board', slot: 'SHELF', name: 'Regal', shelf: 'board' },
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
  ...inSlot('BACKGROUND', { ...BACKGROUNDS, ...OPPONENT_BACKGROUNDS, ...SECOND_WIN_BACKGROUNDS }),
  ...inSlot('HAT', { ...HATS, ...STAR_HATS, ...OPPONENT_HATS, ...SECOND_WIN_HATS }),
  ...inSlot('GLASSES', { ...GLASSES, ...OPPONENT_GLASSES, ...SECOND_WIN_GLASSES }),
  ...inSlot('NECK', { ...NECKS, ...STAR_NECKS, ...OPPONENT_NECKS, ...SECOND_WIN_NECKS }),
  ...inSlot('HAND', { ...HANDS, ...STAR_HANDS, ...OPPONENT_HANDS, ...SECOND_WIN_HANDS }),
  ...inSlot('BLADE', BLADES),
  ...inSlot('GRIP', GRIPS),
  ...inSlot('TOPPER', { ...TOPPERS, ...SECOND_WIN_TOPPERS }),
  ...inSlot('FRIEND', { ...FRIENDS, ...STAR_FRIENDS, ...OPPONENT_FRIENDS, ...SECOND_WIN_FRIENDS }),
  ...inSlot('ANIMATION', MOVES),
  ...inSlot('SHELF', BOARDS),
};

/** The board the shelf has without a choice. */
export const BASE_BOARD: MascotItemId = 'OAK';

/** The colours of the board of a shelf. */
export function boardOf(shelf: Shelf): Board {
  const item = shelf.board ? ITEMS[shelf.board] : undefined;
  return item?.board ?? ITEMS[BASE_BOARD].board!;
}

/** The colour the mascot has without a choice. */
export const BASE_SKIN: MascotItemId = 'CORAL';

/** The stick it holds without a choice, and what it does when it is tapped. */
export const BASE_BLADE: MascotItemId = 'CLASSIC_BLADE';
export const BASE_GRIP: MascotItemId = 'CLASSIC_GRIP';
export const BASE_ANIMATION: MascotItemId = 'WIGGLE';

/** What a place holds without a choice; `null` where it can be empty. */
export function baseOf(slot: MascotSlot): MascotItemId | null {
  const bases: Partial<Record<MascotSlot, MascotItemId>> = {
    SKIN: BASE_SKIN,
    SHELF: BASE_BOARD,
    BLADE: BASE_BLADE,
    GRIP: BASE_GRIP,
    ANIMATION: BASE_ANIMATION,
  };
  return bases[slot] ?? null;
}

/** The names of the gadgets a level gives, e.g. for «Neu für Okti: Zylinder». */
export function levelGadgets(level: number): string[] {
  return PLACES.flatMap((p) => {
    const id = levelLook(level)[p.place];
    return id ? [ITEMS[id].name] : [];
  });
}

/** A gadget in a hand: its shapes and how they are moved relative to the hand. */
export interface Held {
  shapes: Shape[];
  t: string | null;
}

/** A friend: what swims at the side, and what shows behind the octopus. */
export interface Friend {
  shapes: Shape[];
  back: Shape[];
  /** It carries writing: it is never shown mirrored. */
  upright: boolean;
}

/** A look, ready to draw. */
export interface Dressed {
  skin: Skin;
  background: Background | null;
  hat: Shape[];
  glasses: Shape[];
  neck: Shape[];
  /** What the free hand holds. */
  hand: Held | null;
  /** The stick is on the right of the picture; the free hand and the friend are on the other side. */
  stickRight: boolean;
  grip: Shape[];
  blade: Shape[];
  topper: Shape[];
  friend: Friend | null;
  move: Move;
}

function shapesOf(id: MascotItemId | undefined, slot: MascotSlot): Shape[] {
  const item = id ? ITEMS[id] : undefined;
  return item?.slot === slot ? (item.shapes ?? []) : [];
}

/** The drawing of a part that is never missing: what was picked, or what it is without a choice. */
function partOf(id: MascotItemId | undefined, slot: MascotSlot): Shape[] {
  const picked = shapesOf(id, slot);
  return picked.length > 0 ? picked : (ITEMS[baseOf(slot)!].shapes ?? []);
}

function heldIn(id: MascotItemId | undefined): Held | null {
  const item = id ? ITEMS[id] : undefined;
  return item?.slot === 'HAND' ? { shapes: item.shapes ?? [], t: item.t || null } : null;
}

function friendOf(id: MascotItemId | undefined): Friend | null {
  const item = id ? ITEMS[id] : undefined;
  return item?.slot === 'FRIEND' ? { shapes: item.shapes ?? [], back: item.back ?? [], upright: item.upright === true } : null;
}

/** Looks up the drawings of a look. A gadget in the wrong place, or one this version does not know, is left out. */
export function dress(look: Look): Dressed {
  const skin = look.skin ? ITEMS[look.skin] : undefined;
  const background = look.background ? ITEMS[look.background] : undefined;
  const animation = look.animation ? ITEMS[look.animation] : undefined;
  return {
    skin: skin?.skin ?? ITEMS[BASE_SKIN].skin!,
    background: background?.background ?? null,
    hat: shapesOf(look.hat, 'HAT'),
    glasses: shapesOf(look.glasses, 'GLASSES'),
    neck: shapesOf(look.neck, 'NECK'),
    hand: heldIn(look.hand),
    stickRight: (look.stick ?? BASE_SIDE) === 'RIGHT',
    grip: partOf(look.grip, 'GRIP'),
    blade: partOf(look.blade, 'BLADE'),
    topper: shapesOf(look.topper, 'TOPPER'),
    friend: friendOf(look.friend),
    move: animation?.move ?? BASE_MOVE,
  };
}
