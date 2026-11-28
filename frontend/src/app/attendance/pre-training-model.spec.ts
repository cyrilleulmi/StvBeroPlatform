import { describe, expect, it } from 'vitest';
import { durationText, isDesign, neighbour, preTrainingAttending, preTrainingView } from './pre-training-model';

const practice = (pre: string | null, start = '2026-12-03T20:20:00+01:00', end = '2026-12-03T21:50:00+01:00') => ({
  start,
  end,
  preTraining: pre ? { title: 'Joggen', start: pre } : null,
});

describe('preTrainingView (TER-29, TER-31)', () => {
  it('has nothing to show without a pre-training', () => {
    expect(preTrainingView(practice(null))).toBeNull();
    expect(preTrainingView({ start: '2026-12-03T20:20:00+01:00', end: '2026-12-03T21:50:00+01:00' })).toBeNull();
  });

  it('gives the three times and the two durations', () => {
    expect(preTrainingView(practice('2026-12-03T20:00:00+01:00'))).toEqual({
      title: 'Joggen',
      start: '20:00',
      practiceStart: '20:20',
      end: '21:50',
      leadMinutes: 20,
      practiceMinutes: 90,
      share: 18,
    });
  });

  it('keeps a short pre-training wide enough to read in the time bar', () => {
    expect(preTrainingView(practice('2026-12-03T20:15:00+01:00'))?.share).toBe(16);
  });

  it('never gives a long pre-training more than half of the time bar', () => {
    expect(preTrainingView(practice('2026-12-03T17:00:00+01:00'))?.share).toBe(50);
  });

  it('shows nothing if the pre-training does not start before the practice', () => {
    expect(preTrainingView(practice('2026-12-03T20:20:00+01:00'))).toBeNull();
    expect(preTrainingView(practice('2026-12-03T20:40:00+01:00'))).toBeNull();
  });
});

describe('durationText', () => {
  it('says minutes and hours the plain way', () => {
    expect(durationText(20)).toBe('20 Min.');
    expect(durationText(60)).toBe('1 Std.');
    expect(durationText(90)).toBe('1 Std. 30 Min.');
  });
});

describe('preTrainingAttending (ANM-18)', () => {
  const counts = { attending: 6, declined: 3, maybe: 2, pending: 5 };

  it('is the number of players who are at the pre-training', () => {
    expect(preTrainingAttending({ ...practice('2026-12-03T20:00:00+01:00'), preTrainingCounts: counts })).toBe(6);
    expect(
      preTrainingAttending({ ...practice('2026-12-03T20:00:00+01:00'), preTrainingCounts: { ...counts, attending: 0 } }),
    ).toBe(0);
  });

  it('shows nothing without counts and for a cancelled event', () => {
    expect(preTrainingAttending(practice('2026-12-03T20:00:00+01:00'))).toBeNull();
    expect(
      preTrainingAttending({
        ...practice('2026-12-03T20:00:00+01:00'),
        preTrainingCounts: counts,
        status: 'CANCELLED',
      }),
    ).toBeNull();
  });
});

describe('design proposals (E-123)', () => {
  it('knows its two keys', () => {
    expect(isDesign('b')).toBe(true);
    expect(isDesign('c')).toBe(true);
    expect(isDesign('a')).toBe(false);
    expect(isDesign(null)).toBe(false);
  });

  it('switches between the two', () => {
    expect(neighbour('b', 1)).toBe('c');
    expect(neighbour('c', 1)).toBe('b');
    expect(neighbour('b', -1)).toBe('c');
  });
});
