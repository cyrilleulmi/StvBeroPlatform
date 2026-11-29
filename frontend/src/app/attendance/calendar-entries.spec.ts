import { beginOf, entryTime, eventsByDay } from './calendar-entries';

const until = (time: string) => `bis ${time}`;

/** Weekend camp Fri 27.11. 18:00 to Sun 29.11.2026 14:00 (Zurich, UTC+1). */
const camp = { id: 'camp', start: '2026-11-27T17:00:00Z', end: '2026-11-29T13:00:00Z' };
/** Practice Thu 19.11. 20:20–21:50 with a pre-training at 20:00. */
const practice = {
  id: 'practice',
  start: '2026-11-19T19:20:00Z',
  end: '2026-11-19T20:50:00Z',
  preTraining: { start: '2026-11-19T19:00:00Z' },
  myResponse: { status: 'PENDING' },
};

describe('calendar entries (E-158)', () => {
  it('puts an event over a weekend on every day it touches', () => {
    const map = eventsByDay([camp]);
    expect([...map.keys()]).toEqual(['2026-11-27', '2026-11-28', '2026-11-29']);
  });

  it('keeps an event that ends at midnight on its day', () => {
    const late = { id: 'late', start: '2026-11-27T21:00:00Z', end: '2026-11-27T23:00:00Z' };
    expect([...eventsByDay([late]).keys()]).toEqual(['2026-11-27']);
  });

  it('shows an event that began before the grid on the days of the grid it reaches', () => {
    const map = eventsByDay([
      { id: 'x', start: '2026-10-24T08:00:00Z', end: '2026-10-27T08:00:00Z' },
    ]);
    expect(map.get('2026-10-26')?.map((t) => t.id)).toEqual(['x']);
  });

  it('names the begin on the first day and until when on the following ones', () => {
    expect(entryTime(camp, '2026-11-27', until)).toBe('18:00');
    expect(entryTime(camp, '2026-11-28', until)).toBe('bis So 14:00');
    expect(entryTime(camp, '2026-11-29', until)).toBe('bis 14:00');
  });

  it('begins with the pre-training (TER-31), unless the person skips it (ANM-14)', () => {
    expect(beginOf(practice)).toBe('2026-11-19T19:00:00Z');
    expect(entryTime(practice, '2026-11-19', until)).toBe('20:00');
    const skips = { ...practice, myResponse: { status: 'ATTENDING', preTraining: 'DECLINED' } };
    expect(entryTime(skips, '2026-11-19', until)).toBe('20:20');
    // «vielleicht» at the practice, not at the pre-training (E-191)
    const maybe = { ...practice, myResponse: { status: 'MAYBE', preTraining: 'DECLINED' } };
    expect(entryTime(maybe, '2026-11-19', until)).toBe('20:20');
    const away = { ...practice, myResponse: { status: 'DECLINED', preTraining: 'DECLINED' } };
    expect(entryTime(away, '2026-11-19', until)).toBe('20:00');
  });

  it('places a pre-training before midnight on its own day', () => {
    // Pre-training Sat 23:30, practice Sun 00:15 to 01:00: the event begins on Saturday
    const night = {
      start: '2026-11-28T23:15:00Z',
      end: '2026-11-29T00:00:00Z',
      preTraining: { start: '2026-11-28T22:30:00Z' },
    };
    expect([...eventsByDay([night]).keys()]).toEqual(['2026-11-28', '2026-11-29']);
  });
});
