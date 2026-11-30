import { clockTime, clockTimeOnDay, dayKey, lastDayKey, parts, weekday } from '../core/time';
import { preTrainingView, WithPreTraining } from './pre-training-model';

/**
 * Every event as a bar to scale, «Zeitbalken» (E-124, E-125, E-127). A practice with a pre-training
 * has the pre-training hatched before the practice; a practice without one, and every other event, is filled from
 * start to end. A match day reaches from the departure to the approximate return: each match filled and numbered, the
 * legend names the opponent of every number, the rest light (TER-33, TER-34).
 */

/** What the bar needs of an event. */
export interface WithTimes extends WithPreTraining {
  type?: string;
  matchSlots?: { start: string; end: string; opponent: string; home: boolean }[];
  departure?: string;
  approximateReturn?: string;
}

/** A part of the bar in percent of its width. `pre` hatched, `main` and `match` filled, `rest` light. */
export interface BarSegment {
  kind: 'pre' | 'main' | 'match' | 'rest';
  from: number;
  to: number;
  /** A small gap before the next part, where two parts meet. */
  gap: boolean;
  /** Matches: 1 for the first, 2 for the second …, the same number as in the legend (E-127). */
  number?: number;
}

/** A time above the bar, at the place where its part begins. */
export interface BarLabel {
  time: string;
  at: number;
  /** `start` and `end` stand at the edges, so that they do not stick out of the bar. */
  edge: 'start' | 'end' | null;
  /** Departure and return are quieter than the start of a match. */
  kind: 'time' | 'departure' | 'match' | 'return';
}

/** An opponent of a match day, with the number of its match. */
export interface BarOpponent {
  name: string;
  time: string;
  home: boolean;
  number: number;
}

export interface TimeBar {
  kind: 'pre-training' | 'match-day' | 'plain';
  segments: BarSegment[];
  labels: BarLabel[];
  /** The times would overlap side by side: they stand almost upright (E-125). */
  crowded: boolean;
  opponents: BarOpponent[];
  /** Match days: «10:35», `null` if unknown. */
  departure: string | null;
  /** Match days: «19:40», `null` without a driving time. */
  approximateReturn: string | null;
}

/**
 * How much room a time needs, in percent of the width of the bar: the widest time and the gap between two. The
 * component measures both (E-200), so the times stand upright exactly when they would overlap at this width.
 */
export interface LabelRoom {
  label: number;
  gap: number;
}

/** Until the bar is measured: about the width of «09:30» in percent of the bar on a phone, and a little. */
export const DEFAULT_ROOM: LabelRoom = { label: 14, gap: 2 };

/** The room of a time of `labelPx` in a bar of `barPx`, with 6px between two times. */
export function labelRoom(labelPx: number, barPx: number): LabelRoom {
  if (!(labelPx > 0) || !(barPx > 0)) return DEFAULT_ROOM;
  // Half percents: a bar that grows by a pixel does not place its times anew
  const share = (px: number) => Math.round((px / barPx) * 200) / 2;
  return { label: share(labelPx), gap: share(6) };
}

export function timeBar(event: WithTimes, room: LabelRoom = DEFAULT_ROOM): TimeBar | null {
  const start = Date.parse(event.start);
  const end = Date.parse(event.end);
  if (!(end > start)) return null;
  const empty = { crowded: false, opponents: [], departure: null, approximateReturn: null };

  const pre = preTrainingView(event);
  if (pre) {
    return {
      ...empty,
      kind: 'pre-training',
      segments: [
        { kind: 'pre', from: 0, to: pre.share, gap: true },
        { kind: 'main', from: pre.share, to: 100, gap: false },
      ],
      ...place(
        [
          { time: pre.start, at: 0, edge: 'start', kind: 'time' },
          { time: pre.practiceStart, at: pre.share, edge: null, kind: 'time' },
          { time: pre.end, at: 100, edge: 'end', kind: 'time' },
        ],
        room,
      ),
    };
  }

  const slots = event.type === 'MATCH_DAY' ? (event.matchSlots ?? []) : [];
  if (slots.length > 0) return matchDay(event, slots, start, end, room);

  return {
    ...empty,
    kind: 'plain',
    segments: [{ kind: 'main', from: 0, to: 100, gap: false }],
    ...place(
      [
        { time: clockTime(event.start), at: 0, edge: 'start', kind: 'time' },
        { time: endLabel(event.start, event.end), at: 100, edge: 'end', kind: 'time' },
      ],
      room,
    ),
  };
}

/** The end names its day where it is not the day of the start (E-158): «So 14:00» for a weekend camp. */
function endLabel(start: string, end: string): string {
  const time = clockTime(end);
  return lastDayKey(start, end) === dayKey(start) ? time : `${weekday(parts(end))} ${time}`;
}

/** From the departure to the return, or over the matches where those are unknown (TER-34). */
function matchDay(
  event: WithTimes,
  slots: NonNullable<WithTimes['matchSlots']>,
  start: number,
  end: number,
  room: LabelRoom,
): TimeBar {
  const departure = event.departure ? Date.parse(event.departure) : null;
  const back = event.approximateReturn ? Date.parse(event.approximateReturn) : null;
  const from = Math.min(departure ?? start, start, ...slots.map((s) => Date.parse(s.start)));
  const to = Math.max(back ?? end, end, ...slots.map((s) => Date.parse(s.end)));
  const at = (t: number) => round(((t - from) / (to - from)) * 100);
  const matches = slots.map((s, i) => ({
    from: at(Date.parse(s.start)),
    to: at(Date.parse(s.end)),
    number: i + 1,
  }));
  const iso = (t: number) => new Date(t).toISOString();
  const labels: BarLabel[] = [];
  if (departure !== null) {
    labels.push({
      time: clockTime(iso(departure)),
      at: at(departure),
      edge: null,
      kind: 'departure',
    });
  }
  slots.forEach((s, i) =>
    labels.push({ time: clockTime(s.start), at: matches[i].from, edge: null, kind: 'match' }),
  );
  if (back !== null)
    labels.push({
      time: clockTimeOnDay(iso(back), event.start),
      at: at(back),
      edge: null,
      kind: 'return',
    });
  return {
    kind: 'match-day',
    segments: [
      { kind: 'rest', from: 0, to: 100, gap: false },
      ...matches.map((m) => ({ kind: 'match' as const, ...m, gap: false })),
    ],
    ...place(labels, room),
    opponents: slots.map((s, i) => ({
      name: s.opponent,
      time: clockTime(s.start),
      home: s.home,
      number: i + 1,
    })),
    departure: departure === null ? null : clockTime(iso(departure)),
    // A return after midnight names its day (TML-06)
    approximateReturn: back === null ? null : clockTimeOnDay(iso(back), event.start),
  };
}

/**
 * Side by side, a time stands to the right of its place, at the end of the bar to its left. If two would overlap at
 * the width of the bar (`room`), all of them stand almost upright instead, so that none has to be left out (E-125,
 * E-200).
 */
function place(labels: BarLabel[], room: LabelRoom): { labels: BarLabel[]; crowded: boolean } {
  const sorted = [...labels].sort((a, b) => a.at - b.at);
  const flat = sorted.map((l) => ({
    ...l,
    edge: l.at === 0 ? ('start' as const) : l.at + room.label > 100 ? ('end' as const) : null,
  }));
  const span = (l: BarLabel): [number, number] =>
    l.edge === 'end' ? [l.at - room.label, l.at] : [l.at, l.at + room.label];
  const crowded = flat.some((l, i) => i > 0 && span(flat[i - 1])[1] + room.gap > span(l)[0]);
  // Upright, every time stands at its own place
  return crowded
    ? { labels: sorted.map((l) => ({ ...l, edge: null })), crowded }
    : { labels: flat, crowded };
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}
