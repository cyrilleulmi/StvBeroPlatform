import type { EventSummary } from '../../api/types';
import { preTrainingOpen } from '../../attendance/response-choice';
import { dayKey, lastDayKey } from '../../core/time';

/** How many days the start page looks ahead, today included: Wednesday to Tuesday (E-203). */
export const START_DAYS = 7;

/** The events of the start page in one list sorted by start, and what the cards need to know about them. */
export interface StartEvents {
  events: EventSummary[];
  /** The next practice that is not over: filled with its colour (E-105). */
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

const DAY = 86_400_000;

/** The day `days` after a day of Zurich («2026-11-18» + 6 is «2026-11-24»). */
export function plusDays(day: string, days: number): string {
  // Calendar arithmetic on the local date in UTC: no offset, no daylight saving time involved
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

/** No response yet, or «dabei» without a word on the pre-training (ANM-14). */
export function unanswered(response: EventSummary['myResponse']): boolean {
  return response.status === 'PENDING' || preTrainingOpen(response);
}

/**
 * The events the start page asks the person about (E-203): the ones of {@link startEvents} she has not answered and
 * that are not over. Their cards are open; every other card is folded to one line. The IDs in the order of the list.
 */
export function unansweredIds(shown: StartEvents): string[] {
  return shown.events
    .filter((e) => !shown.overIds.includes(e.id))
    .filter((e) => unanswered(e.myResponse))
    .map((e) => e.id);
}

/**
 * Events of the start page (TER-25, E-203). `events` are the upcoming events of the own teams in chronological order
 * (`GET /api/events`), `now` is the backend clock. Cancelled events and events that ended before today stay out.
 *
 * 1. Every event of the next seven days, today included (on a Wednesday: until Tuesday): practices, match days and
 *    other events. Practices that are voluntary for the person stay out (E-196); they are on `/termine`.
 * 2. The next match day of each own team, whenever it is (AUF-35, E-182).
 * 3. Every other event («Anlass», type `OTHER`) that is not over, whenever it is; one that says from when it
 *    shows (`startPageDays`, TER-38) only from then on.
 * 4. Pinned events (TER-26).
 * 5. Of today, also what is over: what stood here this morning stays until the end of the day (E-188).
 *
 * All in one list sorted by start, each event once.
 */
export function startEvents(events: EventSummary[], now: string): StartEvents {
  const at = Date.parse(now);
  const today = dayKey(now);
  const last = plusDays(today, START_DAYS - 1);
  const planned = events.filter((e) => e.status !== 'CANCELLED');
  const open = planned.filter((e) => Date.parse(e.end) > at);
  // A practice the person is not expected at only shows if it is pinned (TER-26)
  const voluntaryPractice = (e: EventSummary) => e.type === 'PRACTICE' && e.myParticipation === 'OPTIONAL';
  const overToday = planned.filter(
    (e) =>
      Date.parse(e.end) <= at && lastDayKey(e.start, e.end) === today && (!voluntaryPractice(e) || e.pinned),
  );
  const byStart = (a: EventSummary, b: EventSummary) => Date.parse(a.start) - Date.parse(b.start);
  // What has begun earlier and is still on (a camp over the weekend) belongs to these days too
  const days = open.filter((e) => dayKey(e.start) <= last && !voluntaryPractice(e));
  const matchDays = nextMatchDays(open.filter((e) => e.type === 'MATCH_DAY').sort(byStart));
  // An «Anlass» shows always, or from so many days before its start as it says (TER-38)
  const others = open.filter(
    (e) => e.type === 'OTHER' && (e.startPageDays == null || dayKey(e.start) <= plusDays(today, e.startPageDays)),
  );
  const pinned = open.filter((e) => e.pinned);

  const chosen = new Map<string, EventSummary>();
  for (const e of [...overToday, ...days, ...matchDays, ...others, ...pinned]) chosen.set(e.id, e);
  // A stable sort keeps the order of the API for events with the same start
  const list = planned.filter((e) => chosen.has(e.id)).sort(byStart);
  const firstPractice = list.find((e) => e.type === 'PRACTICE' && Date.parse(e.end) > at) ?? null;
  return {
    events: list,
    firstPracticeId: firstPractice?.id ?? null,
    matchDayId: matchDays[0]?.id ?? null,
    matchDayIds: matchDays.map((e) => e.id),
    overIds: overToday.map((e) => e.id),
  };
}
