import { describe, expect, it } from 'vitest';
import { TEXTS } from '../core/texts';
import type { EventVariant } from '../api/types';
import { checkForm, checkTimes, variantDefaults, type FormContext } from './event-form-checks';
import { EMPTY, type FormValues, type MatchRow } from './event-form-model';

const single: FormContext = { asSeries: false, matchDay: false, optionalTeamIds: [], matches: [] };
const values = (patch: Partial<FormValues>): FormValues => ({
  ...EMPTY,
  date: '2026-11-17',
  teamIds: ['t1'],
  ...patch,
});
const row = (time: string): MatchRow => ({
  key: 1,
  id: null,
  source: 'MANUAL',
  opponent: 'Unihockey Beispielstadt',
  time,
  home: true,
  result: null,
  missingAtSu: false,
});

describe('checkTimes (E-163)', () => {
  it('normalises the times as on leaving the field', () => {
    const r = checkTimes({ start: '1830', end: '20.15', other: 'x' }, ['start', 'end'] as const);
    expect(r.values).toEqual({ start: '18:30', end: '20:15', other: 'x' });
    expect(r.errors).toEqual({});
  });

  it('says at the field that something is no time and keeps it', () => {
    const r = checkTimes({ start: '25:00' }, ['start'] as const);
    expect(r.values.start).toBe('25:00');
    expect(r.errors.start).toBe(TEXTS.common.timeInvalid);
  });
});

describe('checkForm', () => {
  it('sends «1830» typed and sent with Enter as 18:30', () => {
    const r = checkForm(values({ start: '1830', end: '2000' }), single);
    expect(r.fields).toEqual({});
    expect(r.values.start).toBe('18:30');
    expect(r.values.end).toBe('20:00');
  });

  it('explains a time that is no time instead of comparing it', () => {
    const r = checkForm(values({ start: '18:3x', end: '20:00' }), single);
    expect(r.fields).toEqual({ start: TEXTS.common.timeInvalid });
  });

  it('checks the pre-training time only while the pre-training is on', () => {
    expect(checkForm(values({ preTrainingTime: 'abc' }), single).fields).toEqual({});
    const on = checkForm(values({ preTraining: true, preTrainingTitle: 'Goalies', preTrainingTime: 'abc' }), single);
    expect(on.fields.preTrainingTime).toBe(TEXTS.common.timeInvalid);
  });

  it('normalises and checks the times of the matches of a match day', () => {
    const matchDay = { ...single, matchDay: true, matches: [row('1400')] };
    const r = checkForm(values({ type: 'MATCH_DAY', meetingPointTime: '12', meetingPointLocation: 'Halle' }), matchDay);
    expect(r.matches[0].time).toBe('14:00');
    expect(r.values.meetingPointTime).toBe('12:00');
    expect(checkForm(values({ type: 'MATCH_DAY' }), { ...matchDay, matches: [row('99')] }).matchFields).toEqual({
      '1-time': TEXTS.common.timeInvalid,
    });
  });

  it('still asks for the required fields', () => {
    const r = checkForm(values({ title: ' ', date: '', start: '', teamIds: [] }), single);
    expect(Object.keys(r.fields)).toEqual(['title', 'date', 'start', 'teamIds']);
  });
});

describe('variantDefaults (VAR-09, E-164)', () => {
  const variant = (patch: Partial<EventVariant>): EventVariant =>
    ({
      id: 'v',
      teamId: 't1',
      kind: 'PRACTICE',
      eventType: 'PRACTICE',
      name: 'Training',
      standard: true,
      responseDeadlineHours: 24,
      attendanceCheck: false,
      ...patch,
    }) as EventVariant;
  const variants = [
    variant({ id: 'practice', responseDeadlineHours: 12, attendanceCheck: true }),
    variant({ id: 'match', kind: 'MATCH_DAY', eventType: 'MATCH_DAY', responseDeadlineHours: 48 }),
    variant({ id: 'su', kind: 'SU_MATCH_DAY', eventType: 'MATCH_DAY', responseDeadlineHours: 72 }),
    variant({ id: 'camp', kind: 'CUSTOM', standard: false, responseDeadlineHours: 168 }),
  ];

  it('takes the standard variant of the type', () => {
    expect(variantDefaults(variants, 'PRACTICE', '')).toEqual({ responseDeadline: '12', attendanceCheck: true });
    expect(variantDefaults(variants, 'MATCH_DAY', '')).toEqual({ responseDeadline: '48', attendanceCheck: false });
  });

  it('takes the own variant that fits the type', () => {
    expect(variantDefaults(variants, 'PRACTICE', 'camp')?.responseDeadline).toBe('168');
    expect(variantDefaults(variants, 'OTHER', 'camp')).toBeNull();
  });

  it('knows nothing before the variants are loaded', () => {
    expect(variantDefaults([], 'PRACTICE', '')).toBeNull();
  });
});

describe('checkForm with an end date (E-170)', () => {
  it('lets a single event end on a later day, also earlier in the day', () => {
    expect(checkForm(values({ endDate: '2026-11-18', start: '18:00', end: '10:00' }), single).fields).toEqual({});
  });

  it('refuses an end date before the date', () => {
    const r = checkForm(values({ endDate: '2026-11-16' }), single);
    expect(r.fields.endDate).toBe(TEXTS.eventForm.endDateBeforeStart);
  });

  it('ignores it for a match day: it ends on its day', () => {
    const matchDay = { ...single, matchDay: true };
    const r = checkForm(values({ type: 'MATCH_DAY', endDate: '2026-11-18', start: '18:00', end: '10:00' }), matchDay);
    expect(r.fields.end).toBe(TEXTS.eventForm.endAfterStart);
  });
});
