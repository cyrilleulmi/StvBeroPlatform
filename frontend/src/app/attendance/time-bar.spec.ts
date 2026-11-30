import { describe, expect, it } from 'vitest';
import { labelRoom, timeBar } from './time-bar';

const day = (time: string) => `2026-11-22T${time}:00+01:00`;
const slot = (start: string, end: string, opponent: string, home = false) => ({
  start: day(start),
  end: day(end),
  opponent,
  home,
});

describe('timeBar (E-124, E-125)', () => {
  it('fills a practice without a pre-training from start to end', () => {
    const bar = timeBar({ type: 'PRACTICE', start: day('19:00'), end: day('20:30') });
    expect(bar?.kind).toBe('plain');
    expect(bar?.segments).toEqual([{ kind: 'main', from: 0, to: 100, gap: false }]);
    expect(bar?.labels.map((l) => l.time)).toEqual(['19:00', '20:30']);
    expect(bar?.crowded).toBe(false);
  });

  it('names the day of the end of an event over several days (E-158)', () => {
    const camp = timeBar({ type: 'OTHER', start: '2026-11-20T18:00:00+01:00', end: day('14:00') });
    expect(camp?.labels.map((l) => l.time)).toEqual(['18:00', 'So 14:00']);
    const late = timeBar({ type: 'OTHER', start: day('22:00'), end: '2026-11-23T00:00:00+01:00' });
    expect(late?.labels.map((l) => l.time)).toEqual(['22:00', '00:00']);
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

  it('reaches from the departure to the return, every match numbered (TER-34, E-127)', () => {
    const bar = timeBar({
      type: 'MATCH_DAY',
      start: day('10:00'),
      end: day('14:50'),
      departure: day('08:00'),
      approximateReturn: day('18:00'),
      matchSlots: [slot('10:00', '10:50', 'UHC Nord', true), slot('14:00', '14:50', 'UHC Süd')],
    });
    expect(bar?.kind).toBe('match-day');
    expect(bar?.segments.map((s) => [s.kind, s.from, s.to, s.number])).toEqual([
      ['rest', 0, 100, undefined],
      ['match', 20, 28.3, 1],
      ['match', 60, 68.3, 2],
    ]);
    expect(bar?.labels.map((l) => [l.time, l.kind])).toEqual([
      ['08:00', 'departure'],
      ['10:00', 'match'],
      ['14:00', 'match'],
      ['18:00', 'return'],
    ]);
    expect(bar?.crowded).toBe(false);
    expect(bar?.labels.map((l) => l.edge)).toEqual(['start', null, null, 'end']);
    expect(bar?.opponents).toEqual([
      { name: 'UHC Nord', time: '10:00', home: true, number: 1 },
      { name: 'UHC Süd', time: '14:00', home: false, number: 2 },
    ]);
    expect(bar?.departure).toBe('08:00');
    expect(bar?.approximateReturn).toBe('18:00');
  });

  it('names the day of a return after midnight (TML-06)', () => {
    const bar = timeBar({
      type: 'MATCH_DAY',
      start: day('20:00'),
      end: day('22:50'),
      departure: day('18:00'),
      approximateReturn: '2026-11-23T00:30:00+01:00',
      matchSlots: [slot('20:00', '20:50', 'UHC Nord'), slot('22:00', '22:50', 'UHC Süd')],
    });
    expect(bar?.approximateReturn).toBe('Mo 00:30');
    expect(bar?.labels.at(-1)?.time).toBe('Mo 00:30');
  });

  it('stands the times upright instead of leaving one out when they would overlap (E-125)', () => {
    const bar = timeBar({
      type: 'MATCH_DAY',
      start: day('09:00'),
      end: day('11:50'),
      departure: day('08:30'),
      approximateReturn: day('12:30'),
      matchSlots: [
        slot('09:00', '09:50', 'A'),
        slot('10:00', '10:50', 'B'),
        slot('11:00', '11:50', 'C'),
      ],
    });
    expect(bar?.crowded).toBe(true);
    expect(bar?.labels.map((l) => l.time)).toEqual(['08:30', '09:00', '10:00', '11:00', '12:30']);
    expect(bar?.labels.every((l) => l.edge === null)).toBe(true);
    // The matches are numbered in the order of time
    expect(bar?.opponents.map((o) => o.number)).toEqual([1, 2, 3]);
  });

  it('reaches over the matches where departure and return are unknown', () => {
    const bar = timeBar({
      type: 'MATCH_DAY',
      start: day('09:00'),
      end: day('09:50'),
      matchSlots: [slot('09:00', '09:50', 'A'), slot('11:00', '11:50', 'B')],
    });
    expect(bar?.labels.map((l) => [l.time, l.kind])).toEqual([
      ['09:00', 'match'],
      ['11:00', 'match'],
    ]);
    expect(bar?.departure).toBeNull();
    expect(bar?.approximateReturn).toBeNull();
  });

  it('fills a match day without matches like any other event', () => {
    expect(
      timeBar({ type: 'MATCH_DAY', start: day('09:00'), end: day('17:00'), matchSlots: [] })?.kind,
    ).toBe('plain');
  });

  it('stands the times upright by the width of the bar, not by a fixed guess (E-200)', () => {
    const matchDay = {
      type: 'MATCH_DAY' as const,
      start: day('09:00'),
      end: day('11:50'),
      departure: day('08:30'),
      approximateReturn: day('12:30'),
      matchSlots: [
        slot('09:00', '09:50', 'A'),
        slot('10:00', '10:50', 'B'),
        slot('11:00', '11:50', 'C'),
      ],
    };
    // A wide card: «09:30» of 40px in 900px, five times fit side by side
    const wide = timeBar(matchDay, labelRoom(40, 900));
    expect(wide?.crowded).toBe(false);
    expect(wide?.labels.at(-1)?.edge).toBe('end');
    // A phone: the same times in 300px overlap
    expect(timeBar(matchDay, labelRoom(40, 300))?.crowded).toBe(true);

    // A pre-training of 20 minutes before 90: fine on a phone, upright in a very narrow bar
    const practice = {
      type: 'PRACTICE' as const,
      start: day('20:20'),
      end: day('21:50'),
      preTraining: { title: 'Joggen', start: day('20:00') },
    };
    expect(timeBar(practice, labelRoom(40, 300))?.crowded).toBe(false);
    expect(timeBar(practice, labelRoom(40, 120))?.crowded).toBe(true);
  });

  it('knows the room of a time in half percents, with a default while nothing is measured', () => {
    expect(labelRoom(40, 300)).toEqual({ label: 13.5, gap: 2 });
    expect(labelRoom(0, 300)).toEqual({ label: 14, gap: 2 });
    expect(labelRoom(40, 0)).toEqual({ label: 14, gap: 2 });
  });
});
