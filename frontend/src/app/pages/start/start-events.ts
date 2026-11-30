import type { EventSummary } from '../../api/types';
import { preTrainingOpen } from '../../attendance/response-choice';
import { dayKey, lastDayKey, parts } from '../../core/time';

/** Which week the practices on the start page are from (TER-25). */
export type StartWeekKind = 'current' | 'next' | 'later';

export interface StartWeek {
  kind: StartWeekKind;
  /** Monday of that week in Zurich, «2026-11-30». */
  monday: string;
}

/** The events of the start page in one list sorted by start, and what the cards need to know about them. */
export interface StartEvents {
  events: EventSummary[];
  /** The week of the practices; `null` without upcoming practices. */
  week: StartWeek | null;
  /** The first practice of the list: it carries the week as its eyebrow. */
  firstPracticeId: string | null;
  /** The next match day, shown whenever there is one (AUF-35); the first of `matchDayIds`. */
  matchDayId: string | null;
  /** The next match day of each own team (AUF-35, E-182), by start; one event once. */
  matchDayIds: string[];
  /** Events of today that are over: they stay until the end of the day, nobody responds any more (E-188). */
  overIds: string[];
}

/**
 * The next match day of each own team (AUF-35, E-182): a player in two teams sees both when they play on the same
 * day. Own teams are those with a team role of the caller; without that information all teams of the event count.
 */
function nextMatchDays(matchDays: EventSummary[]): EventSummary[] {
  const next = new Map<string, EventSummary>();
  for (const e of matchDays) {
    const teams = e.teams ?? [];
    const own = teams.filter((t) => t.myTeamRole);
    const keys = (own.length > 0 ? own : teams).map((t) => t.id);
    for (const team of keys.length > 0 ? keys : ['']) {
      if (!next.has(team)) next.set(team, e);
    }
  }
  return [...new Set(next.values())];
}

/**
 * What the start page still asks the person (E-202): the events of {@link startEvents} she has not answered, or
 * answered «dabei» without a word on the pre-training (ANM-14). What is over cannot be answered any more and is
 * left out. The IDs in the order of the list.
 */
export function unansweredIds(shown: StartEvents): string[] {
  return shown.events
    .filter((e) => !shown.overIds.includes(e.id))
    .filter((e) => unanswered(e.myResponse))
    .map((e) => e.id);
}

/** No response yet, or «dabei» without a word on the pre-training (ANM-14). */
export function unanswered(response: EventSummary['myResponse']): boolean {
  return response.status === 'PENDING' || preTrainingOpen(response);
}

const DAY = 86_400_000;

/** Monday of the week (Monday to Sunday, Europe/Zurich) of an instant, as «2026-11-16». */
export function mondayOf(iso: string): string {
  const t = parts(iso);
  // Calendar arithmetic on the local date in UTC: no offset, no daylight saving time involved
  const date = Date.UTC(t.year, t.month - 1, t.day);
  const weekday = (new Date(date).getUTCDay() + 6) % 7; // Monday 0 … Sunday 6
  return new Date(date - weekday * DAY).toISOString().slice(0, 10);
}

function weekKind(monday: string, nowMonday: string): StartWeekKind {
  if (monday === nowMonday) return 'current';
  const next = new Date(Date.parse(nowMonday) + 7 * DAY).toISOString().slice(0, 10);
  return monday === next ? 'next' : 'later';
}

/**
 * Events of the start page (TER-25, E-113). `events` are the upcoming events of the own teams in chronological order
 * (`GET /api/events`), `now` is the backend clock. Cancelled events and events that ended before today stay out.
 *
 * 1. The practices of the week (Monday to Sunday, Europe/Zurich) of the next practice that is not over: this week's
 *    remaining practices, or, when they are all over, those of the next week that has practices. Practices that are
 *    voluntary for the person stay out and do not decide the week (E-196); they are on `/termine`.
 * 2. The next match day of each own team, whenever it is (AUF-35, E-182).
 * 3. Pinned events (TER-26).
 * 4. The practices, match days and pinned events of today that are over: what stood here this morning stays until
 *    the end of the day (E-188).
 *
 * All in one list sorted by start, each event once.
 */
export function startEvents(events: EventSummary[], now: string): StartEvents {
  const at = Date.parse(now);
  const today = dayKey(now);
  const planned = events.filter((e) => e.status !== 'CANCELLED');
  const open = planned.filter((e) => Date.parse(e.end) > at);
  // A practice the person is expected at; a voluntary one only shows if it is pinned (TER-26)
  const practice = (e: EventSummary) => e.type === 'PRACTICE' && e.myParticipation !== 'OPTIONAL';
  const overToday = planned.filter(
    (e) =>
      Date.parse(e.end) <= at &&
      lastDayKey(e.start, e.end) === today &&
      (practice(e) || e.type === 'MATCH_DAY' || e.pinned),
  );
  const byStart = (a: EventSummary, b: EventSummary) => Date.parse(a.start) - Date.parse(b.start);
  const practices = open.filter(practice).sort(byStart);
  const firstPractice = practices[0] ?? null;
  const monday = firstPractice ? mondayOf(firstPractice.start) : null;
  const ofWeek = monday ? practices.filter((e) => mondayOf(e.start) === monday) : [];
  const matchDays = nextMatchDays(open.filter((e) => e.type === 'MATCH_DAY').sort(byStart));
  const pinned = open.filter((e) => e.pinned);

  const chosen = new Map<string, EventSummary>();
  for (const e of [...overToday, ...ofWeek, ...matchDays, ...pinned]) chosen.set(e.id, e);
  // A stable sort keeps the order of the API for events with the same start
  const list = planned.filter((e) => chosen.has(e.id)).sort(byStart);
  return {
    events: list,
    week: monday ? { kind: weekKind(monday, mondayOf(now)), monday } : null,
    firstPracticeId: firstPractice?.id ?? null,
    matchDayId: matchDays[0]?.id ?? null,
    matchDayIds: matchDays.map((e) => e.id),
    overIds: overToday.map((e) => e.id),
  };
}
