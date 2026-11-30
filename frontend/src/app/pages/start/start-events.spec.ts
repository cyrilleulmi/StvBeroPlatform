import type { EventSummary } from '../../api/types';
import { plusDays, startEvents, unansweredIds } from './start-events';

/** An event in Zurich winter time (+01:00), lasting 90 minutes. */
const event = (
  id: string,
  type: EventSummary['type'],
  start: string,
  extra: Partial<EventSummary> = {},
): EventSummary =>
  ({
    id,
    type,
    status: 'PLANNED',
    pinned: false,
    start: `${start}:00+01:00`,
    end: new Date(Date.parse(`${start}:00+01:00`) + 90 * 60_000).toISOString(),
    ...extra,
  }) as EventSummary;
const ids = (events: EventSummary[]) => events.map((e) => e.id);

// Test data set: Mon 16.11.2026 06:00; the seven days are Mon 16.11. to Sun 22.11.
const NOW = '2026-11-16T06:00:00+01:00';
const TUE = event('tue', 'PRACTICE', '2026-11-17T18:30');
const THU = event('thu', 'PRACTICE', '2026-11-19T19:00');
const SUN_MATCH = event('sun-match', 'MATCH_DAY', '2026-11-22T09:30');
const NEXT_TUE = event('next-tue', 'PRACTICE', '2026-11-24T18:30');
const NEXT_SAT_MATCH = event('next-sat-match', 'MATCH_DAY', '2026-11-28T14:00');
const PARTY = event('party', 'OTHER', '2026-12-05T19:00');
const DINNER = event('dinner', 'OTHER', '2026-12-11T19:00', { pinned: true });

describe('plusDays', () => {
  it('counts days of the calendar, over months and years', () => {
    expect(plusDays('2026-11-18', 6)).toBe('2026-11-24');
    expect(plusDays('2026-11-28', 6)).toBe('2026-12-04');
    expect(plusDays('2026-12-28', 6)).toBe('2027-01-03');
    // The night the clocks change is a day like any other
    expect(plusDays('2027-03-27', 1)).toBe('2027-03-28');
  });
});

describe('startEvents (TER-25, E-203)', () => {
  it('shows nothing without events', () => {
    const r = startEvents([], NOW);
    expect(r.events).toEqual([]);
    expect(r.firstPracticeId).toBeNull();
    expect(r.matchDayId).toBeNull();
  });

  it('shows every event of the next seven days, today and the seventh day included', () => {
    const today = event('today', 'PRACTICE', '2026-11-16T20:00');
    const eighth = event('eighth', 'PRACTICE', '2026-11-23T18:30');
    const r = startEvents([today, TUE, THU, SUN_MATCH, eighth, NEXT_TUE], NOW);
    expect(ids(r.events)).toEqual(['today', 'tue', 'thu', 'sun-match']);
    expect(r.firstPracticeId).toBe('today');
  });

  it('on a Wednesday shows Wednesday to Tuesday, both included', () => {
    const wed = event('wed', 'PRACTICE', '2026-11-18T18:00');
    const nextWed = event('next-wed', 'PRACTICE', '2026-11-25T18:00');
    const r = startEvents([wed, THU, SUN_MATCH, NEXT_TUE, nextWed], '2026-11-18T06:00:00+01:00');
    expect(ids(r.events)).toEqual(['wed', 'thu', 'sun-match', 'next-tue']);
  });

  it('goes by the day in Zurich, not by hours: late on the seventh day is still in', () => {
    // Mon 16.11. 23:30: Sun 22.11. 23:00 is the seventh day, Mon 23.11. 00:30 the eighth
    const late = event('late', 'PRACTICE', '2026-11-22T23:00');
    const after = event('after', 'PRACTICE', '2026-11-23T00:30');
    const r = startEvents([late, after], '2026-11-16T23:30:00+01:00');
    expect(ids(r.events)).toEqual(['late']);
  });

  it('shows every other event that is not over, whenever it is, pinned or not', () => {
    const r = startEvents([TUE, PARTY, DINNER], NOW);
    expect(ids(r.events)).toEqual(['tue', 'party', 'dinner']);
  });

  it('shows an «Anlass» that says from when only from that day on (TER-38)', () => {
    // The party of Sat 05.12. shows from 14 days before: from Sat 21.11.
    const party = { ...PARTY, startPageDays: 14 } as EventSummary;
    expect(ids(startEvents([TUE, party], NOW).events)).toEqual(['tue']);
    expect(ids(startEvents([party], '2026-11-20T23:00:00+01:00').events)).toEqual([]);
    expect(ids(startEvents([party], '2026-11-21T00:30:00+01:00').events)).toEqual(['party']);
    // Within the seven days and pinned it shows whatever it says
    const soon = event('soon', 'OTHER', '2026-11-20T19:00', { startPageDays: 1 });
    const pinned = { ...party, id: 'pinned-party', pinned: true } as EventSummary;
    expect(ids(startEvents([soon, pinned], NOW).events)).toEqual(['soon', 'pinned-party']);
  });

  it('shows a pinned practice beyond the seven days (TER-26)', () => {
    const pinned = { ...NEXT_TUE, pinned: true };
    expect(ids(startEvents([TUE, pinned], NOW).events)).toEqual(['tue', 'next-tue']);
  });

  it('keeps what is over today until the end of the day, and nothing of yesterday (E-188)', () => {
    // Tue 17.11. 21:00: the practice of the evening has ended
    const lunch = event('lunch', 'OTHER', '2026-11-17T12:00');
    const yesterday = event('yesterday', 'PRACTICE', '2026-11-16T18:30');
    const r = startEvents([yesterday, lunch, TUE, THU], '2026-11-17T21:00:00+01:00');
    expect(ids(r.events)).toEqual(['lunch', 'tue', 'thu']);
    expect(r.overIds).toEqual(['lunch', 'tue']);
    // The next practice that is not over is the filled one
    expect(r.firstPracticeId).toBe('thu');
  });

  it('keeps an event that began before today and is still on', () => {
    // A camp from Sat 14.11. to Mon 16.11. 16:00
    const camp = event('camp', 'OTHER', '2026-11-14T09:00', { end: '2026-11-16T16:00:00+01:00' });
    expect(ids(startEvents([camp, TUE], NOW).events)).toEqual(['camp', 'tue']);
  });

  it('leaves out the practices that are voluntary for the person, unless pinned (E-196, TER-26)', () => {
    const voluntary = event('voluntary', 'PRACTICE', '2026-11-18T19:00', { myParticipation: 'OPTIONAL' });
    const pinned = event('voluntary-pinned', 'PRACTICE', '2026-11-19T07:00', {
      myParticipation: 'OPTIONAL',
      pinned: true,
    });
    const matchDay = { ...SUN_MATCH, myParticipation: 'OPTIONAL' } as EventSummary;
    const r = startEvents([TUE, voluntary, pinned, THU, matchDay], NOW);
    expect(ids(r.events)).toEqual(['tue', 'voluntary-pinned', 'thu', 'sun-match']);
    expect(r.firstPracticeId).toBe('tue');
  });

  it('leaves out cancelled events everywhere, also when pinned', () => {
    const cancelled = (e: EventSummary) => ({ ...e, status: 'CANCELLED' }) as EventSummary;
    const r = startEvents([cancelled(TUE), THU, cancelled(SUN_MATCH), NEXT_SAT_MATCH, cancelled(DINNER)], NOW);
    expect(ids(r.events)).toEqual(['thu', 'next-sat-match']);
    expect(r.matchDayId).toBe('next-sat-match');
  });

  it('shows the next match day also when it is weeks ahead (AUF-35)', () => {
    const far = event('far-match', 'MATCH_DAY', '2027-01-17T10:00');
    const r = startEvents([TUE, far], NOW);
    expect(ids(r.events)).toEqual(['tue', 'far-match']);
    expect(r.matchDayIds).toEqual(['far-match']);
  });

  it('shows the next match day of each own team, also on the same day (E-182)', () => {
    const team = (id: string, myTeamRole: 'PLAYER' | 'COACH' | null = 'PLAYER') => ({ id, name: id, myTeamRole });
    const one = event('match-1', 'MATCH_DAY', '2026-11-22T09:30', { teams: [team('t1')] } as Partial<EventSummary>);
    const two = event('match-2', 'MATCH_DAY', '2026-11-22T13:00', { teams: [team('t2')] } as Partial<EventSummary>);
    const later = event('match-1b', 'MATCH_DAY', '2026-11-29T09:30', { teams: [team('t1')] } as Partial<EventSummary>);
    // A match day of the own team together with a team she is not in counts for her team only
    const shared = event('match-3', 'MATCH_DAY', '2026-11-21T10:00', {
      teams: [team('t1'), team('t9', null)],
    } as Partial<EventSummary>);
    let r = startEvents([TUE, one, two, later], NOW);
    expect(ids(r.events)).toEqual(['tue', 'match-1', 'match-2']);
    expect(r.matchDayIds).toEqual(['match-1', 'match-2']);
    expect(r.matchDayId).toBe('match-1');
    // A match day within the seven days that is not the next one of its team shows too, without being «the next»
    r = startEvents([shared, one, two], NOW);
    expect(ids(r.events)).toEqual(['match-3', 'match-1', 'match-2']);
    expect(r.matchDayIds).toEqual(['match-3', 'match-2']);
  });

  it('shows an event that is chosen for several reasons once, in the order of start', () => {
    // Pinned, an «Anlass» and within the seven days
    const brunch = event('brunch', 'OTHER', '2026-11-21T10:00', { pinned: true });
    const r = startEvents([TUE, brunch, SUN_MATCH, DINNER], NOW);
    expect(ids(r.events)).toEqual(['tue', 'brunch', 'sun-match', 'dinner']);
  });

  it('works without a practice', () => {
    const r = startEvents([SUN_MATCH, DINNER], NOW);
    expect(ids(r.events)).toEqual(['sun-match', 'dinner']);
    expect(r.firstPracticeId).toBeNull();
  });
});

describe('unansweredIds (E-203)', () => {
  const answered = (status: string, preTraining?: string) =>
    ({ myResponse: { status, ...(preTraining ? { preTraining } : {}) } }) as Partial<EventSummary>;

  it('names what the person has not answered yet: these cards are open, the others folded', () => {
    const r = startEvents(
      [
        event('tue', 'PRACTICE', '2026-11-17T18:30', answered('ATTENDING')),
        event('thu', 'PRACTICE', '2026-11-19T19:00', answered('PENDING')),
        event('sun-match', 'MATCH_DAY', '2026-11-22T09:30', answered('DECLINED')),
        event('dinner', 'OTHER', '2026-12-11T19:00', { pinned: true, ...answered('PENDING') }),
      ],
      NOW,
    );
    expect(ids(r.events)).toEqual(['tue', 'thu', 'sun-match', 'dinner']);
    expect(unansweredIds(r)).toEqual(['thu', 'dinner']);
  });

  it('still asks who is «dabei» without a word on the pre-training (ANM-14)', () => {
    const r = startEvents(
      [
        event('tue', 'PRACTICE', '2026-11-17T18:30', answered('ATTENDING', 'PENDING')),
        event('thu', 'PRACTICE', '2026-11-19T19:00', answered('ATTENDING', 'ATTENDING')),
      ],
      NOW,
    );
    expect(unansweredIds(r)).toEqual(['tue']);
  });

  it('leaves out what is over: it cannot be answered any more', () => {
    // Tue 17.11. 21:00: the practice of today has ended without an answer
    const r = startEvents(
      [
        event('tue', 'PRACTICE', '2026-11-17T18:30', answered('PENDING')),
        event('thu', 'PRACTICE', '2026-11-19T19:00', answered('PENDING')),
      ],
      '2026-11-17T21:00:00+01:00',
    );
    expect(r.overIds).toEqual(['tue']);
    expect(unansweredIds(r)).toEqual(['thu']);
  });

  it('is empty when everything is answered', () => {
    const r = startEvents([event('tue', 'PRACTICE', '2026-11-17T18:30', answered('MAYBE'))], NOW);
    expect(unansweredIds(r)).toEqual([]);
  });
});
