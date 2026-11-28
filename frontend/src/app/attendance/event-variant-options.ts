import type { EventSection, EventType, VariantColor } from '../api/types';

/** Choices of the variant dialog (VAR): colours, event types and the sections of the event page. */
export const COLORS: VariantColor[] = [
  'GREEN',
  'TEAL',
  'BLUE',
  'VIOLET',
  'PINK',
  'RED',
  'ORANGE',
  'YELLOW',
  'GREY',
];
export const TYPES: EventType[] = ['PRACTICE', 'MATCH_DAY', 'OTHER'];
const MATCH_DAY_SECTIONS: EventSection[] = [
  'RESPONSES',
  'MATCHES',
  'CALL_UP',
  'TIMELINE',
  'DRIVER_LIST',
  'LINEUPS',
  'ATTENDANCE',
  'DETAILS',
];
const PLAIN_SECTIONS: EventSection[] = ['RESPONSES', 'ATTENDANCE', 'DETAILS'];

export interface SectionRow {
  section: EventSection;
  shown: boolean;
}

function sectionsOf(type: EventType): EventSection[] {
  return type === 'MATCH_DAY' ? MATCH_DAY_SECTIONS : PLAIN_SECTIONS;
}

/** The shown sections in their order, then the hidden ones the event type has. */
export function rowsFor(type: EventType, shown: EventSection[] | undefined): SectionRow[] {
  const all = sectionsOf(type);
  const visible = (shown ?? all).filter((x) => all.includes(x));
  return [
    ...visible.map((section) => ({ section, shown: true })),
    ...all.filter((x) => !visible.includes(x)).map((section) => ({ section, shown: false })),
  ];
}
