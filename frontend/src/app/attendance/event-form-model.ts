import type { EventDetail, EventType, Match, Series, SeriesInput } from '../api/types';
import { TEXTS } from '../core/texts';
import { inputParts } from '../core/time';
import { NO_PRE_TRAINING, valuesOfEvent, valuesOfSeries } from './pre-training-form';

/** The values of the event form (`event-form.ts`), their start values and the names the API uses for them. */

export type Weekday = SeriesInput['weekday'];

export const WEEKDAYS: Weekday[] = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
];

export interface FormValues {
  type: EventType;
  title: string;
  date: string;
  /** Day the event ends (E-170); empty: the day it begins. */
  endDate: string;
  start: string;
  end: string;
  weekday: Weekday;
  validFrom: string;
  validUntil: string;
  teamIds: string[];
  /** Teams invited without obligation («freiwillig», TER-15). */
  optionalTeamIds: string[];
  /** Chosen event variant; empty: the standard variant of the type (VAR-03). */
  variantId: string;
  location: string;
  mapsUrl: string;
  notes: string;
  responseDeadline: string;
  meetingPointTime: string;
  meetingPointLocation: string;
  attendanceCheck: boolean;
  /**
   * Only for an event of the type OTHER: from how many days before its start it shows on the start page (TER-38);
   * empty: always.
   */
  startPage: string;
  /** Pre-training of a practice (TER-32); see `pre-training-form.ts`. */
  preTraining: boolean;
  preTrainingTitle: string;
  preTrainingTime: string;
}

/** A match in the form of a match day (AUF-14). Empty `id`: new, created on saving. */
export interface MatchRow {
  key: number;
  id: string | null;
  source: Match['source'];
  opponent: string;
  time: string;
  home: boolean;
  result: string | null;
  /** Imported and no longer delivered by swiss unihockey: may be removed (SUH-06). */
  missingAtSu: boolean;
}

export type Field = keyof FormValues;

export const EMPTY: FormValues = {
  type: 'PRACTICE',
  title: TEXTS.events.type.PRACTICE,
  date: '',
  endDate: '',
  start: '18:30',
  end: '20:00',
  weekday: 'TUESDAY',
  validFrom: '',
  validUntil: '',
  teamIds: [],
  optionalTeamIds: [],
  variantId: '',
  location: '',
  mapsUrl: '',
  notes: '',
  responseDeadline: '24',
  meetingPointTime: '',
  meetingPointLocation: '',
  attendanceCheck: false,
  startPage: '',
  ...NO_PRE_TRAINING,
};

/** The choices of «Auf der Startseite anzeigen» in days before the start; the empty one is «Immer» (TER-38). */
export const START_PAGE_DAYS = [56, 28, 14, 7] as const;

/** The choices, with the stored value of the event if it is none of them (set through the API). */
export function startPageChoices(current: string): number[] {
  const days = Number(current);
  const known = START_PAGE_DAYS.some((d) => d === days);
  return current && !known ? [...START_PAGE_DAYS, days].sort((a, b) => b - a) : [...START_PAGE_DAYS];
}

/** What the API gets: the days for an event of the type OTHER, otherwise nothing (TER-38). */
export function startPageDays(w: Pick<FormValues, 'type' | 'startPage'>): number | null {
  return w.type === 'OTHER' && w.startPage ? Number(w.startPage) : null;
}

/** Field names of the API mapped to the fields of the form. */
export const API_FIELDS: Record<string, Field> = {
  start: 'start',
  end: 'end',
  teamIds: 'teamIds',
  title: 'title',
  startTime: 'start',
  endTime: 'end',
  validFrom: 'validFrom',
  validUntil: 'validUntil',
  responseDeadlineHours: 'responseDeadline',
  notes: 'notes',
  'location.name': 'location',
  'location.mapsUrl': 'mapsUrl',
  'meetingPoint.time': 'meetingPointTime',
  'meetingPoint.location': 'meetingPointLocation',
  'preTraining.title': 'preTrainingTitle',
  'preTraining.start': 'preTrainingTime',
  'preTraining.startTime': 'preTrainingTime',
};

/** The form values of an event as the API delivers it. */
export function valuesOfEventDetail(t: EventDetail): FormValues {
  const b = inputParts(t.start);
  const endDay = inputParts(t.end).date;
  return {
    ...EMPTY,
    type: t.type,
    title: t.title,
    date: b.date,
    endDate: endDay === b.date ? '' : endDay,
    start: b.time,
    end: inputParts(t.end).time,
    teamIds: t.teams.map((x) => x.id),
    optionalTeamIds: t.optionalTeamIds ?? [],
    // Only a variant of the team's own is a choice; the standard one is the empty entry
    variantId: t.variant && !t.variant.standard ? t.variant.id : '',
    location: t.location?.name ?? '',
    mapsUrl: t.location?.mapsUrl ?? '',
    notes: t.notes ?? '',
    responseDeadline: String(t.responseDeadlineHours ?? 24),
    meetingPointTime: t.meetingPoint?.time ? inputParts(t.meetingPoint.time).time : '',
    meetingPointLocation: t.meetingPoint?.location ?? '',
    attendanceCheck: t.attendanceCheck ?? false,
    startPage: t.startPageDays ? String(t.startPageDays) : '',
    ...valuesOfEvent(t),
  };
}

/** A match of a match day as a row of the form. */
export function matchRow(m: Match, key: number): MatchRow {
  return {
    key,
    id: m.id,
    source: m.source,
    opponent: m.opponent,
    time: inputParts(m.startTime).time,
    home: m.home,
    result: m.result ?? null,
    missingAtSu: m.source !== 'MANUAL' && m.missingAtSu,
  };
}

/** The form values of a series as the API delivers it. */
export function valuesOfSeriesData(s: Series): FormValues {
  return {
    ...EMPTY,
    type: s.type,
    title: s.title,
    weekday: s.weekday,
    start: s.startTime,
    end: s.endTime,
    validFrom: s.validFrom,
    validUntil: s.validUntil ?? '',
    teamIds: s.teamIds,
    optionalTeamIds: s.optionalTeamIds ?? [],
    location: s.location?.name ?? '',
    responseDeadline: String(s.responseDeadlineHours ?? 24),
    attendanceCheck: s.attendanceCheck ?? false,
    ...valuesOfSeries(s),
  };
}
