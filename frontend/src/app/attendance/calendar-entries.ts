import { clockTime, dayKey, lastDayKey, parts, weekday } from '../core/time';
import { daysFrom } from './calendar-dates';

/** What the calendar view needs of an event to place it on its days. */
export interface CalendarTimes {
  start: string;
  end: string;
  preTraining?: { start: string } | null;
  myResponse?: { status: string; preTraining?: string | null } | null;
}

/**
 * When the event begins for the person (TER-31, as the calendar subscription, CAL): with the pre-training, unless
 * she is «dabei» or «vielleicht» at the practice and skips the pre-training (ANM-14, E-191).
 */
export function beginOf(t: CalendarTimes): string {
  const pre = t.preTraining;
  const skips =
    !!t.myResponse && t.myResponse.status !== 'DECLINED' && t.myResponse.preTraining === 'DECLINED';
  return pre && !skips ? pre.start : t.start;
}

/**
 * The events of each day, in the order given (E-158): an event over several days is on every day it touches, from
 * the day it begins (with the pre-training) to the day of its end. Days outside the grid are simply not asked for.
 */
export function eventsByDay<T extends CalendarTimes>(events: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const t of events) {
    const begin = beginOf(t);
    for (const key of daysFrom(dayKey(begin), lastDayKey(begin, t.end))) {
      const list = map.get(key) ?? [];
      list.push(t);
      map.set(key, list);
    }
  }
  return map;
}

/**
 * The time before the title on a day (E-158): the begin on its first day, «20:00» with a pre-training (TER-31);
 * on the following days until when it lasts, with `until`: «bis 14:00» on the last day, «bis So 14:00» before.
 */
export function entryTime(t: CalendarTimes, day: string, until: (time: string) => string): string {
  const begin = beginOf(t);
  if (day <= dayKey(begin)) return clockTime(begin);
  const end = clockTime(t.end);
  return until(day === lastDayKey(begin, t.end) ? end : `${weekday(parts(t.end))} ${end}`);
}
