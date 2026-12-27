import type { AnalysisRangeKind } from '@stv/api/types';

/** The time span of a team analysis as chosen on the page (SUH-17, E-194). */
export interface RangeChoice {
  kind: AnalysisRangeKind;
  /** Matches or seasons; 1 for «Nur diese Saison». */
  count: number;
}

/** How many matches or seasons can be chosen, and how many it is without a choice. */
export const RANGE_COUNTS = {
  MATCHES: { byDefault: 10, max: 50 },
  SEASONS: { byDefault: 2, max: 5 },
} as const;

/** The kinds in the order of the select, with their word in the URL (`?zeitraum=`). */
export const RANGE_KINDS: { kind: AnalysisRangeKind; param: string }[] = [
  { kind: 'MATCHES', param: 'spiele' },
  { kind: 'SEASONS', param: 'saisons' },
  { kind: 'SEASON', param: 'saison' },
];

/** A whole number from 1 to `max`; anything else is the default. */
function count(text: string | undefined, byDefault: number, max: number): number {
  const n = Number(text);
  if (!text || !Number.isInteger(n)) return byDefault;
  return Math.min(Math.max(n, 1), max);
}

/**
 * The time span of `?zeitraum=spiele|saisons|saison&anzahl=<n>`. Without anything the last ten matches; an unknown
 * word counts as «spiele», a count out of range is brought into it.
 */
export function rangeFromQuery(zeitraum: string | undefined, anzahl: string | undefined): RangeChoice {
  const kind = RANGE_KINDS.find((k) => k.param === zeitraum)?.kind ?? 'MATCHES';
  if (kind === 'SEASON') return { kind, count: 1 };
  const limits = RANGE_COUNTS[kind];
  return { kind, count: count(anzahl, limits.byDefault, limits.max) };
}

/** The query parameters of a time span; what is the default is left out (`null`). */
export function rangeQuery(choice: RangeChoice): { zeitraum: string | null; anzahl: number | null } {
  const param = RANGE_KINDS.find((k) => k.kind === choice.kind)?.param ?? null;
  if (choice.kind === 'SEASON') return { zeitraum: param, anzahl: null };
  return {
    zeitraum: choice.kind === 'MATCHES' ? null : param,
    anzahl: choice.count === RANGE_COUNTS[choice.kind].byDefault ? null : choice.count,
  };
}

/** Another kind starts with its own default count. */
export function withKind(kind: AnalysisRangeKind): RangeChoice {
  return { kind, count: kind === 'SEASON' ? 1 : RANGE_COUNTS[kind].byDefault };
}
