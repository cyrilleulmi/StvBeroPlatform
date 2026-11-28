import { describe, expect, it } from 'vitest';
import { TEXTS } from '../core/texts';
import { checkForm, checkTimes, type FormContext } from './event-form-checks';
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
