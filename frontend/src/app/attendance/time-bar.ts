import { clockTime } from '../core/time';
import { preTrainingView, WithPreTraining } from './pre-training-model';

/**
 * PROTOTYPE (proposal C «Zeitbalken», E-123, E-124): every event as a bar to scale. A practice with a pre-training
 * has the pre-training hatched before the practice; a practice without one, and every other event, is filled from
 * start to end; a match day fills only its matches, the rest of the day stays light (TER-33).
 */

/** What the bar needs of an event. */
export interface WithTimes extends WithPreTraining {
  type?: string;
  matchSlots?: { start: string; end: string }[];
}

/** A part of the bar in percent of its width. `pre` hatched, `main` and `match` filled, `rest` light. */
export interface BarSegment {
  kind: 'pre' | 'main' | 'match' | 'rest';
  from: number;
  to: number;
  /** A small gap before the next part, where two parts meet. */
  gap: boolean;
}

/** A time above the bar, at the place where its part begins. */
export interface BarLabel {
  time: string;
  at: number;
  /** `start` and `end` stand at the edges, so that they do not stick out of the bar. */
  edge: 'start' | 'end' | null;
}

export interface TimeBar {
  kind: 'pre-training' | 'match-day' | 'plain';
  segments: BarSegment[];
  labels: BarLabel[];
  /** Match days: «09:30, 11:45» for screen readers. */
  matchTimes: string[];
}

/** About the width of «09:30» in percent of the bar on a phone; two times need this much room plus a little. */
const LABEL = 14;
const PADDING = 2;

export function timeBar(event: WithTimes): TimeBar | null {
  const start = Date.parse(event.start);
  const end = Date.parse(event.end);
  if (!(end > start)) return null;

  const pre = preTrainingView(event);
  if (pre) {
    return {
      kind: 'pre-training',
      segments: [
        { kind: 'pre', from: 0, to: pre.share, gap: true },
        { kind: 'main', from: pre.share, to: 100, gap: false },
      ],
      labels: [
        { time: pre.start, at: 0, edge: 'start' },
        { time: pre.practiceStart, at: pre.share, edge: null },
        { time: pre.end, at: 100, edge: 'end' },
      ],
      matchTimes: [],
    };
  }

  const slots = event.type === 'MATCH_DAY' ? (event.matchSlots ?? []) : [];
  if (slots.length > 0) {
    // The day reaches from its start to its end, and at least over all matches
    const from = Math.min(start, ...slots.map((s) => Date.parse(s.start)));
    const to = Math.max(end, ...slots.map((s) => Date.parse(s.end)));
    const at = (t: number) => round(((t - from) / (to - from)) * 100);
    const matches = slots.map((s) => ({
      from: at(Date.parse(s.start)),
      to: at(Date.parse(s.end)),
    }));
    return {
      kind: 'match-day',
      segments: [
        { kind: 'rest', from: 0, to: 100, gap: false },
        ...matches.map((m) => ({ kind: 'match' as const, ...m, gap: false })),
      ],
      labels: spread([
        // The matches first: when they are played matters more than when the day begins and ends
        ...slots.map((s, i) => ({ time: clockTime(s.start), at: matches[i].from, edge: null })),
        { time: clockTime(new Date(from).toISOString()), at: 0, edge: 'start' as const },
        { time: clockTime(new Date(to).toISOString()), at: 100, edge: 'end' as const },
      ]),
      matchTimes: slots.map((s) => clockTime(s.start)),
    };
  }

  return {
    kind: 'plain',
    segments: [{ kind: 'main', from: 0, to: 100, gap: false }],
    labels: [
      { time: clockTime(event.start), at: 0, edge: 'start' },
      { time: clockTime(event.end), at: 100, edge: 'end' },
    ],
    matchTimes: [],
  };
}

/**
 * Keeps the labels in the order given (most important first) as long as they do not overlap. A time stands to the
 * right of its place, at the end of the bar to its left, so that none sticks out.
 */
function spread(candidates: BarLabel[]): BarLabel[] {
  const kept: BarLabel[] = [];
  const span = (l: BarLabel): [number, number] =>
    l.edge === 'end' ? [l.at - LABEL, l.at] : [l.at, l.at + LABEL];
  for (const candidate of candidates) {
    const label: BarLabel =
      candidate.edge === null && candidate.at + LABEL > 100
        ? { ...candidate, edge: 'end' }
        : candidate;
    const [from, to] = span(label);
    if (kept.every((k) => to + PADDING <= span(k)[0] || span(k)[1] + PADDING <= from))
      kept.push(label);
  }
  return kept
    .map((l) => (l.at === 0 && !l.edge ? { ...l, edge: 'start' as const } : l))
    .sort((a, b) => a.at - b.at);
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}
