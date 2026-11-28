import { TEXTS } from '../core/texts';
import { normalizeTime } from '../core/time';
import type { EventType, EventVariant } from '../api/types';
import type { Field, FormValues, MatchRow } from './event-form-model';
import { preTrainingErrors } from './pre-training-form';

/**
 * The time fields of a form, normalised as on leaving the field (E-125), also when the form is sent with Enter while
 * the cursor is still in a field (E-163): «1830» becomes «18:30». A field that holds no time gets
 * `TEXTS.common.timeInvalid`; it keeps what was typed.
 */
export function checkTimes<T extends object, K extends keyof T & string>(
  values: T,
  fields: readonly K[],
): { values: T; errors: Partial<Record<K, string>> } {
  const result: T = { ...values };
  const errors: Partial<Record<K, string>> = {};
  for (const field of fields) {
    const typed = values[field];
    if (typeof typed !== 'string') continue;
    const time = normalizeTime(typed);
    if (time === null) errors[field] = TEXTS.common.timeInvalid;
    else (result as Record<string, unknown>)[field] = time;
  }
  return { values: result, errors };
}

/** What the event form needs to know besides its values. */
export interface FormContext {
  asSeries: boolean;
  matchDay: boolean;
  /** Teams invited without obligation among the chosen ones. */
  optionalTeamIds: string[];
  matches: MatchRow[];
}

/** The outcome of the checks: the normalised values and the errors per field (empty: the form can be sent). */
export interface FormCheck {
  values: FormValues;
  matches: MatchRow[];
  fields: Partial<Record<Field, string>>;
  /** Errors of the matches, key `<key>-opponent` or `<key>-time`. */
  matchFields: Record<string, string>;
}

type Errors = Partial<Record<Field, string>>;
const required = TEXTS.eventForm.required;

/** The checks of the event form in the browser (`event-form.ts`); the backend checks the other rules. */
export function checkForm(input: FormValues, ctx: FormContext): FormCheck {
  const fields: ('start' | 'end' | 'meetingPointTime' | 'preTrainingTime')[] = ['start', 'end'];
  if (ctx.matchDay) fields.push('meetingPointTime');
  if (input.type === 'PRACTICE' && input.preTraining) fields.push('preTrainingTime');
  const times = checkTimes(input, fields);
  const w = times.values;
  const f: Errors = { ...dateErrors(w, ctx.asSeries) };
  const laterDay = endsLater(w, ctx);
  if (laterDay === null) f.endDate = TEXTS.eventForm.endDateBeforeStart;
  if (!w.start) f.start = required('eine Zeit');
  if (!w.end) f.end = required('eine Zeit');
  else if (w.start && !laterDay && !times.errors.start && !times.errors.end && w.end <= w.start) f.end = TEXTS.eventForm.endAfterStart;
  Object.assign(f, preTrainingErrors(w));
  if (w.teamIds.length === 0) f.teamIds = TEXTS.eventForm.teamRequired;
  if (ctx.optionalTeamIds.length > 0 && ctx.optionalTeamIds.length >= w.teamIds.length) {
    f.optionalTeamIds = TEXTS.participation.oneExpected;
  }
  Object.assign(f, placeErrors(w, ctx), deadlineErrors(w.responseDeadline));
  // A time that is no time says so at its field, before anything that compares it (E-163)
  Object.assign(f, times.errors);
  const matches = ctx.matchDay ? ctx.matches.map((z) => checkTimes(z, ['time'] as const)) : [];
  const matchFields: Record<string, string> = {};
  matches.forEach(({ values: z, errors }) => {
    if (z.source !== 'MANUAL') return;
    if (!z.opponent.trim()) matchFields[`${z.key}-opponent`] = required('den Gegner');
    if (!z.time) matchFields[`${z.key}-time`] = required('eine Zeit');
    else if (errors.time) matchFields[`${z.key}-time`] = errors.time;
  });
  return {
    values: w,
    matches: ctx.matchDay ? matches.map((m) => m.values) : ctx.matches,
    fields: f,
    matchFields,
  };
}

/**
 * A single event may end on a later day (E-170): then its end may be earlier in the day than its start. `null`: the
 * end date lies before the date.
 */
function endsLater(w: FormValues, ctx: FormContext): boolean | null {
  if (ctx.asSeries || ctx.matchDay || !w.endDate || !w.date) return false;
  return w.endDate < w.date ? null : w.endDate > w.date;
}

/** Title, and the date of an event or the period of a series. */
function dateErrors(w: FormValues, asSeries: boolean): Errors {
  const f: Errors = {};
  if (!w.title.trim()) f.title = required('einen Titel');
  if (asSeries) {
    if (!w.validFrom) f.validFrom = required('ein Datum');
    if (w.validUntil && w.validFrom && w.validUntil < w.validFrom) f.validUntil = TEXTS.series.untilBeforeFrom;
  } else if (!w.date) {
    f.date = required('ein Datum');
  }
  return f;
}

/** The Google Maps link needs the place (AUF-11); a meeting time needs the meeting point (AUF-12). */
function placeErrors(w: FormValues, ctx: FormContext): Errors {
  const f: Errors = {};
  if (!ctx.asSeries && w.mapsUrl.trim()) {
    if (!w.location.trim()) f.location = required('den Ort');
    if (!/^https:\/\/\S+$/.test(w.mapsUrl.trim())) f.mapsUrl = TEXTS.eventForm.mapsUrlFormat;
  }
  if (ctx.matchDay && w.meetingPointTime && !w.meetingPointLocation.trim()) {
    f.meetingPointLocation = TEXTS.eventForm.meetingPointBoth;
  }
  return f;
}

/** Response deadline in whole hours, 0 to 336 (TER-10). */
function deadlineErrors(text: string): Errors {
  const deadline = Number(text);
  if (text.trim() === '' || !Number.isInteger(deadline)) return { responseDeadline: required('eine ganze Zahl') };
  if (deadline < 0) return { responseDeadline: TEXTS.eventForm.responseDeadlineMin };
  if (deadline > 336) return { responseDeadline: TEXTS.eventForm.responseDeadlineMax };
  return {};
}

/**
 * The defaults a new event or series starts with (VAR-09, E-164): those of the chosen own variant, otherwise those of
 * the standard variant of the type. `null` while the variants of the team are not known.
 */
export function variantDefaults(
  variants: EventVariant[],
  type: EventType,
  variantId: string,
): Pick<FormValues, 'responseDeadline' | 'attendanceCheck'> | null {
  const own = variants.find((v) => v.id === variantId && !v.standard && v.eventType === type);
  const variant = own ?? variants.find((v) => v.standard && v.kind === type);
  return variant ? { responseDeadline: String(variant.responseDeadlineHours), attendanceCheck: variant.attendanceCheck } : null;
}
