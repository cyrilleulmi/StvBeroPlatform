/**
 * Date and time in the time zone of the domain logic (Europe/Zurich), independent of the browser's time zone.
 * Formats according to docs/ui/navigation.md: «Di 17.11.», «18:30», with the year only if it is not the
 * current year of the backend clock.
 */

const ZONE = 'Europe/Zurich';
const WEEKDAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const MONTHS = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
];

const FORMAT = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export interface Parts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

function partsFromMs(ms: number): Parts {
  const t: Record<string, number> = {};
  for (const p of FORMAT.formatToParts(new Date(ms))) {
    if (p.type !== 'literal') t[p.type] = Number(p.value);
  }
  return {
    year: t['year'],
    month: t['month'],
    day: t['day'],
    hour: t['hour'],
    minute: t['minute'],
  };
}

/** Parts of an instant in Zurich. */
export function parts(iso: string): Parts {
  return partsFromMs(Date.parse(iso));
}

const two = (n: number) => String(n).padStart(2, '0');

/** «Di» */
export function weekday(t: Parts): string {
  return WEEKDAYS[new Date(Date.UTC(t.year, t.month - 1, t.day)).getUTCDay()];
}

/** «Di 17.11.», or «Di 12.05.2026» if not in the year `currentYear`. */
export function eventDate(iso: string, currentYear: number | null): string {
  const t = parts(iso);
  const year = currentYear !== null && t.year !== currentYear ? String(t.year) : '';
  return `${weekday(t)} ${two(t.day)}.${two(t.month)}.${year}`;
}

/** «18:30» */
export function clockTime(iso: string): string {
  const t = parts(iso);
  return `${two(t.hour)}:${two(t.minute)}`;
}

/** «00:30» with the weekday in front («Mo 00:30») if it falls on another day than `sameDayAs` (TML-06). */
export function clockTimeOnDay(iso: string, sameDayAs: string): string {
  const t = parts(iso);
  const d = parts(sameDayAs);
  const time = `${two(t.hour)}:${two(t.minute)}`;
  return t.year === d.year && t.month === d.month && t.day === d.day
    ? time
    : `${weekday(t)} ${time}`;
}

/** «November 2026» */
export function month(iso: string): string {
  const t = parts(iso);
  return `${MONTHS[t.month - 1]} ${t.year}`;
}

/** Key of a month, e.g. «2026-11». */
export function monthKey(iso: string): string {
  const t = parts(iso);
  return `${t.year}-${two(t.month)}`;
}

/** Values for `<input type="date">` and the 24-hour time field (`appTime24`): «2026-11-17», «18:30». */
export function inputParts(iso: string): { date: string; time: string } {
  const t = parts(iso);
  return {
    date: `${t.year}-${two(t.month)}-${two(t.day)}`,
    time: `${two(t.hour)}:${two(t.minute)}`,
  };
}

/** Date and time in Zurich as ISO 8601 with offset, e.g. «2026-11-17T18:30:00+01:00». */
export function zurich(date: string, time: string): string {
  const [y, mon, d] = date.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  const local = Date.UTC(y, mon - 1, d, h, min);
  const offset = (utc: number) => {
    const t = partsFromMs(utc);
    return (Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute) - utc) / 60000;
  };
  let minutes = offset(local);
  minutes = offset(local - minutes * 60000);
  const sign = minutes >= 0 ? '+' : '-';
  const amount = Math.abs(minutes);
  return `${date}T${time}:00${sign}${two(Math.floor(amount / 60))}:${two(amount % 60)}`;
}

/** Year of the backend clock (`now` from `GET /api/me`). */
export function yearOf(now: string | undefined): number | null {
  return now ? parts(now).year : null;
}

/** Day of an instant in Zurich as «2026-11-17» (calendar view, KAL). */
export function dayKey(iso: string): string {
  const t = parts(iso);
  return `${t.year}-${two(t.month)}-${two(t.day)}`;
}

/**
 * Day of the last moment of a period (calendar view, KAL): an event that ends at midnight does not touch the next
 * day. Never before the day of the start.
 */
export function lastDayKey(startIso: string, endIso: string): string {
  const last = Math.max(Date.parse(startIso), Date.parse(endIso) - 1);
  return dayKey(new Date(last).toISOString());
}

/** Seven days or more between start and end: the end names its date, a weekday alone would be ambiguous. */
const WEEK = 7 * 86_400_000;

/**
 * When an event takes place: «18:30–20:00» on one day. An event that ends on another day (over midnight, a weekend)
 * names the day of the end, and so of the start too (E-158): «Fr 18:00 – So 14:00»; a week or more apart with the
 * dates, «Fr 27.11. 18:00 – Sa 05.12. 14:00». Ending at midnight stays on the day: «22:00–00:00».
 */
export function periodText(startIso: string, endIso: string): string {
  const from = clockTime(startIso);
  const to = clockTime(endIso);
  if (lastDayKey(startIso, endIso) === dayKey(startIso)) return `${from}–${to}`;
  if (Date.parse(endIso) - Date.parse(startIso) >= WEEK) {
    return `${eventDate(startIso, null)} ${from} – ${eventDate(endIso, null)} ${to}`;
  }
  return `${weekday(parts(startIso))} ${from} – ${weekday(parts(endIso))} ${to}`;
}

/** «November 2026» for a month key «2026-11». */
export function monthName(key: string): string {
  const [year, m] = key.split('-').map(Number);
  return `${MONTHS[m - 1]} ${year}`;
}

/** «Di 17.11.» for a day key «2026-11-17»; with the year if it is not `currentYear`. */
export function dayLabel(key: string, currentYear: number | null): string {
  const [year, m, d] = key.split('-').map(Number);
  const suffix = currentYear !== null && year !== currentYear ? String(year) : '';
  return `${weekday({ year, month: m, day: d, hour: 0, minute: 0 })} ${two(d)}.${two(m)}.${suffix}`;
}

/**
 * A time as typed into a 24-hour field (E-125): «17:30», «17.30», «1730», «930», «9:5» or «9» become «17:30»,
 * «09:30», «09:05», «09:00». `null` for anything that is not a time of day; an empty field stays empty.
 */
export function normalizeTime(text: string): string | null {
  const value = text.trim();
  if (value === '') return '';
  let hours: number;
  let minutes: number;
  const split = /^(\d{1,2})\s*[:.,h ]\s*(\d{1,2})$/.exec(value);
  if (split) {
    hours = Number(split[1]);
    minutes = Number(split[2]);
  } else if (/^\d{1,4}$/.test(value)) {
    // Only digits: «9» and «17» are full hours, «930» and «1730» hours and minutes
    hours = Number(value.length <= 2 ? value : value.slice(0, value.length - 2));
    minutes = value.length <= 2 ? 0 : Number(value.slice(-2));
  } else {
    return null;
  }
  if (hours > 23 || minutes > 59) return null;
  return `${two(hours)}:${two(minutes)}`;
}
