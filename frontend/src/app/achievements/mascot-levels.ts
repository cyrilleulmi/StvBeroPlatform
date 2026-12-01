import type { MascotOutfit } from '../api/types';

/** What the mascot wears: at most one gadget per place. The same as the API has it. */
export type Look = MascotOutfit;

/**
 * What the mascot of each level of the series wears (ERR-13): the gadgets that level gives. From the long steps on
 * a level also gives a whole design. Only the names of the gadgets: the drawings are in mascot-items.ts, which the
 * app loads when it needs them.
 */
export const LEVEL_LOOKS: Look[] = [
  { hat: 'SEEDLING' },
  { hat: 'CHECK_MARK', left: 'PENCIL' },
  { hat: 'HARD_HAT' },
  { glasses: 'ROUND_GLASSES' },
  { hat: 'HEADSET' },
  { left: 'ALARM_CLOCK' },
  { left: 'CALENDAR' },
  { neck: 'TIE' },
  { glasses: 'SUNGLASSES' },
  { hat: 'TOP_HAT' },
  { skin: 'GOLD', glasses: 'MONOCLE', neck: 'BOW_TIE' },
  { skin: 'PINSTRIPE', hat: 'STATION_CAP' },
  { skin: 'DIPLOMAT', hat: 'BERET' },
  { skin: 'PEARL', hat: 'HALO' },
  { skin: 'MYSTIC', hat: 'THIRD_EYE', left: 'CRYSTAL_BALL' },
  { skin: 'MARBLE', hat: 'WIG', neck: 'CHAIN' },
  { skin: 'STEEL', hat: 'KNIGHT_HELMET' },
  { skin: 'HOLOGRAM', hat: 'SPACE_HELMET' },
  { skin: 'COSMOS', background: 'STARDUST', hat: 'CROWN' },
];

/** What the mascot of a level wears; nothing without a level. */
export function levelLook(level: number | null | undefined): Look {
  if (level === null || level === undefined) return {};
  return LEVEL_LOOKS[Math.max(0, Math.min(LEVEL_LOOKS.length - 1, level))];
}

/**
 * What the mascot wears in the end: what the person dressed it in, or what belongs to her level, and over that what
 * it wears by itself (the design of the MVP, ERR-66). `null`: nothing of her own, the level decides.
 */
export function wornLook(outfit: Look | null, forced: Look, level: number | null | undefined): Look | null {
  if (Object.keys(forced).length === 0) return outfit;
  return { ...(outfit ?? levelLook(level)), ...forced };
}
