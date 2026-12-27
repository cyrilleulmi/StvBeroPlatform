import type { MascotOutfit } from '@stv/api/types';

/**
 * What the mascot wears: at most one gadget per place, and `stick` for the side of the picture on which it holds
 * its stick. The same as the API has it.
 */
export type Look = MascotOutfit;

/**
 * What the mascot of each level of the series wears (ERR-13): the gadgets that level gives. From the long steps on
 * a level also gives a whole design, parts for the stick and a fishy friend. Only the names of the gadgets: the drawings are in mascot-items.ts, which the
 * app loads when it needs them.
 */
export const LEVEL_LOOKS: Look[] = [
  { hat: 'SEEDLING' },
  { hat: 'CHECK_MARK', hand: 'PENCIL' },
  { hat: 'HARD_HAT' },
  { glasses: 'ROUND_GLASSES' },
  { hat: 'HEADSET' },
  { hand: 'ALARM_CLOCK' },
  { hand: 'CALENDAR' },
  { neck: 'TIE' },
  { glasses: 'SUNGLASSES' },
  { hat: 'TOP_HAT' },
  { skin: 'GOLD', glasses: 'MONOCLE', neck: 'BOW_TIE', friend: 'GOLDFISH' },
  { skin: 'SWISS', hat: 'STATION_CAP', grip: 'SWISS_GRIP', topper: 'SWISS_FLAG' },
  { skin: 'DIPLOMAT', hat: 'BERET', friend: 'SEAHORSE' },
  { skin: 'PEARL', hat: 'HALO', friend: 'ANGELFISH' },
  { skin: 'MYSTIC', hat: 'THIRD_EYE', hand: 'CRYSTAL_BALL', friend: 'JELLYFISH' },
  { skin: 'MARBLE', hat: 'WIG', neck: 'CHAIN', grip: 'SCEPTRE', topper: 'ORB' },
  { skin: 'STEEL', hat: 'KNIGHT_HELMET', blade: 'SWORD_BLADE', friend: 'SWORDFISH' },
  { skin: 'HOLOGRAM', hat: 'SPACE_HELMET', blade: 'LASER_BLADE', grip: 'LASER_GRIP', friend: 'UFO_SQUID' },
  { skin: 'COSMOS', background: 'STARDUST', hat: 'CROWN', topper: 'COMET', friend: 'SPACE_WHALE', animation: 'SUPERNOVA' },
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
