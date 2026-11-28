import { describe, expect, it } from 'vitest';
import { timeBar } from './time-bar';

const day = (time: string) => `2026-11-22T${time}:00+01:00`;

describe('timeBar (E-124)', () => {
  it('fills a practice without a pre-training from start to end', () => {
    const bar = timeBar({ type: 'PRACTICE', start: day('19:00'), end: day('20:30') });
    expect(bar?.kind).toBe('plain');
    expect(bar?.segments).toEqual([{ kind: 'main', from: 0, to: 100, gap: false }]);
    expect(bar?.labels.map((l) => l.time)).toEqual(['19:00', '20:30']);
  });

  it('hatches the pre-training before the practice', () => {
    const bar = timeBar({
      type: 'PRACTICE',
      start: day('20:20'),
      end: day('21:50'),
      preTraining: { title: 'Joggen', start: day('20:00') },
    });
    expect(bar?.kind).toBe('pre-training');
    expect(bar?.segments.map((s) => [s.kind, s.from, s.to])).toEqual([
      ['pre', 0, 18],
      ['main', 18, 100],
    ]);
    expect(bar?.labels.map((l) => l.time)).toEqual(['20:00', '20:20', '21:50']);
  });

  it('fills only the matches of a match day, the rest stays light', () => {
    const bar = timeBar({
      type: 'MATCH_DAY',
      start: day('08:00'),
      end: day('13:00'),
      matchSlots: [
        { start: day('09:30'), end: day('10:20') },
        { start: day('11:45'), end: day('12:35') },
      ],
    });
    expect(bar?.kind).toBe('match-day');
    expect(bar?.segments.map((s) => [s.kind, s.from, s.to])).toEqual([
      ['rest', 0, 100],
      ['match', 30, 46.7],
      ['match', 75, 91.7],
    ]);
    // «13:00» would touch «11:45»: the start of a match counts more
    expect(bar?.labels.map((l) => l.time)).toEqual(['08:00', '09:30', '11:45']);
    expect(bar?.matchTimes).toEqual(['09:30', '11:45']);
  });

  it('reaches over all matches and leaves out times that would overlap', () => {
    const bar = timeBar({
      type: 'MATCH_DAY',
      start: day('09:00'),
      end: day('09:50'),
      matchSlots: [
        { start: day('09:15'), end: day('10:05') },
        { start: day('11:00'), end: day('11:50') },
      ],
    });
    // «09:00» is too close to the first match and the end «11:50» to the last one: both go
    expect(bar?.labels.map((l) => l.time)).toEqual(['09:15', '11:00']);
    expect(bar?.labels[0].edge).toBe(null);
  });

  it('fills a match day without matches like any other event', () => {
    expect(
      timeBar({ type: 'MATCH_DAY', start: day('09:00'), end: day('17:00'), matchSlots: [] })?.kind,
    ).toBe('plain');
  });

  it('puts a time near the end of the bar to the left of its place', () => {
    const bar = timeBar({
      type: 'MATCH_DAY',
      start: day('09:00'),
      end: day('10:40'),
      matchSlots: [
        { start: day('09:00'), end: day('09:50') },
        { start: day('10:20'), end: day('10:40') },
      ],
    });
    // «10:20» stands at 80 %: room for it to the right, but the end time «10:40» would overlap it
    expect(bar?.labels.map((l) => [l.time, l.edge])).toEqual([
      ['09:00', 'start'],
      ['10:20', null],
    ]);
  });
});
