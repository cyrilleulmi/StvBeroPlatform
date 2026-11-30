import type { EventSummary } from '../../api/types';
import { mondayOf, startEvents, unansweredIds } from './start-events';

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

// Test data set: Mon 16.11.2026 06:00
const NOW = '2026-11-16T06:00:00+01:00';
const TUE = event('tue', 'PRACTICE', '2026-11-17T18:30');
const THU = event('thu', 'PRACTICE', '2026-11-19T19:00');
const SUN_MATCH = event('sun-match', 'MATCH_DAY', '2026-11-22T09:30');
const NEXT_TUE = event('next-tue', 'PRACTICE', '2026-11-24T18:30');
const NEXT_THU = event('next-thu', 'PRACTICE', '2026-11-26T19:00');
const NEXT_SAT_MATCH = event('next-sat-match', 'MATCH_DAY', '2026-11-28T14:00');
const DINNER = event('dinner', 'OTHER', '2026-12-11T19:00', { pinned: true });

describe('mondayOf', () => {
  it('finds the Monday of the week in Zurich, Monday to Sunday', () => {
    expect(mondayOf('2026-11-16T00:00:00+01:00')).toBe('2026-11-16');
    expect(mondayOf('2026-11-22T23:59:00+01:00')).toBe('2026-11-16');
    expect(mondayOf('2026-11-23T00:00:00+01:00')).toBe('2026-11-23');
  });

  it('uses the time in Zurich, not UTC: Sunday 23:30 in Zurich is still that week', () => {
    // 22:30 UTC on Sunday is 23:30 in Zurich; 23:30 UTC on Sunday is already Monday 00:30 in Zurich
    expect(mondayOf('2026-11-22T22:30:00Z')).toBe('2026-11-16');
    expect(mondayOf('2026-11-22T23:30:00Z')).toBe('2026-11-23');
    // Summer time (+02:00) works the same, without a fixed offset
    expect(mondayOf('2027-04-04T21:30:00Z')).toBe('2027-03-29');
    expect(mondayOf('2027-04-04T22:30:00Z')).toBe('2027-04-05');
  });

  it('crosses months and years', () => {
    expect(mondayOf('2027-01-01T12:00:00+01:00')).toBe('2026-12-28');
  });
});

describe('startEvents', () => {
  const all = [TUE, THU, SUN_MATCH, NEXT_TUE, NEXT_THU, NEXT_SAT_MATCH, DINNER];

  it('shows nothing without events', () => {
    expect(startEvents([], NOW)).toEqual({
      events: [],
      week: null,
      firstPracticeId: null,
      matchDayId: null,
      matchDayIds: [],
      overIds: [],
    });
  });

  it('shows the practices left this week, the next match day and the pinned event, by start', () => {
    const r = startEvents(all, NOW);
    expect(ids(r.events)).toEqual(['tue', 'thu', 'sun-match', 'dinner']);
    expect(r.week).toEqual({ kind: 'current', monday: '2026-11-16' });
    expect(r.firstPracticeId).toBe('tue');
    expect(r.matchDayId).toBe('sun-match');
  });

  it('keeps a practice that is over until the end of its day (E-188)', () => {
    // Tue 19:00: the practice of Tue 18:30 runs until 20:00
    let r = startEvents(all, '2026-11-17T19:00:00+01:00');
    expect(ids(r.events)).toEqual(['tue', 'thu', 'sun-match', 'dinner']);
    expect(r.overIds).toEqual([]);
    // Tue 20:00: it is over, but stays for the rest of the day; the next practice carries the week
    r = startEvents(all, '2026-11-17T20:00:00+01:00');
    expect(ids(r.events)).toEqual(['tue', 'thu', 'sun-match', 'dinner']);
    expect(r.overIds).toEqual(['tue']);
    expect(r.week?.kind).toBe('current');
    expect(r.firstPracticeId).toBe('thu');
    // Wed 00:00: gone
    r = startEvents(all, '2026-11-18T00:00:00+01:00');
    expect(ids(r.events)).toEqual(['thu', 'sun-match', 'dinner']);
    expect(r.overIds).toEqual([]);
  });

  it('keeps the match day of today after its last match, next to the next one (E-188)', () => {
    // Sun 15:00: the match day of 09:30 is over; the next match day is on Saturday
    const r = startEvents(all, '2026-11-22T15:00:00+01:00');
    expect(ids(r.events)).toEqual(['sun-match', 'next-tue', 'next-thu', 'next-sat-match', 'dinner']);
    expect(r.overIds).toEqual(['sun-match']);
    expect(r.matchDayId).toBe('next-sat-match');
    expect(r.matchDayIds).toEqual(['next-sat-match']);
  });

  it('does not keep a cancelled event, an event of yesterday or an unpinned «Anlass» of today', () => {
    const cancelled = event('cancelled', 'PRACTICE', '2026-11-17T10:00', { status: 'CANCELLED' });
    const yesterday = event('yesterday', 'PRACTICE', '2026-11-16T18:30');
    const other = event('other', 'OTHER', '2026-11-17T10:00');
    const pinned = event('pinned', 'OTHER', '2026-11-17T11:00', { pinned: true });
    const r = startEvents([yesterday, cancelled, other, pinned, THU], '2026-11-17T20:00:00+01:00');
    expect(ids(r.events)).toEqual(['pinned', 'thu']);
    expect(r.overIds).toEqual(['pinned']);
  });

  it('leaves out the practices that are voluntary for the person; they do not decide the week (E-196)', () => {
    const voluntary = event('voluntary', 'PRACTICE', '2026-11-18T18:30', { myParticipation: 'OPTIONAL' });
    let r = startEvents([TUE, voluntary, THU, SUN_MATCH], NOW);
    expect(ids(r.events)).toEqual(['tue', 'thu', 'sun-match']);
    // Only a voluntary practice left this week: the week is the one of the next practice one is expected at
    r = startEvents([voluntary, SUN_MATCH, NEXT_TUE], '2026-11-18T08:00:00+01:00');
    expect(ids(r.events)).toEqual(['sun-match', 'next-tue']);
    expect(r.firstPracticeId).toBe('next-tue');
    expect(r.week).toEqual({ kind: 'next', monday: '2026-11-23' });
    // Over today: it does not stay either
    r = startEvents([voluntary, THU], '2026-11-18T21:00:00+01:00');
    expect(ids(r.events)).toEqual(['thu']);
    expect(r.overIds).toEqual([]);
  });

  it('keeps a voluntary practice that is pinned, and voluntary match days (TER-26, E-196)', () => {
    const pinnedVoluntary = event('pinned-voluntary', 'PRACTICE', '2026-11-18T18:30', {
      myParticipation: 'OPTIONAL',
      pinned: true,
    });
    const voluntaryMatch = event('voluntary-match', 'MATCH_DAY', '2026-11-21T10:00', { myParticipation: 'OPTIONAL' });
    const r = startEvents([TUE, pinnedVoluntary, voluntaryMatch], NOW);
    expect(ids(r.events)).toEqual(['tue', 'pinned-voluntary', 'voluntary-match']);
    // The pinned one is no practice of the week: the week is still the one of Tuesday
    expect(r.firstPracticeId).toBe('tue');
  });

  it('shows the practices of next week once all of this week are over', () => {
    const r = startEvents(all, '2026-11-20T08:00:00+01:00');
    expect(ids(r.events)).toEqual(['sun-match', 'next-tue', 'next-thu', 'dinner']);
    expect(r.week).toEqual({ kind: 'next', monday: '2026-11-23' });
  });

  it('takes the week after when next week has no practices (holidays)', () => {
    const later = event('later', 'PRACTICE', '2026-12-01T18:30');
    const laterThu = event('later-thu', 'PRACTICE', '2026-12-03T19:00');
    const r = startEvents([THU, SUN_MATCH, later, laterThu, event('after', 'PRACTICE', '2026-12-08T18:30')],
      '2026-11-20T08:00:00+01:00');
    expect(ids(r.events)).toEqual(['sun-match', 'later', 'later-thu']);
    expect(r.week).toEqual({ kind: 'later', monday: '2026-11-30' });
  });

  it('treats Sunday evening as this week and Monday morning as the next one', () => {
    const sunday = event('sunday', 'PRACTICE', '2026-11-22T20:00');
    const monday = event('monday', 'PRACTICE', '2026-11-23T07:00');
    // Sunday 19:00: the Sunday practice is left this week; Monday's belongs to the next week and stays out
    let r = startEvents([sunday, monday], '2026-11-22T19:00:00+01:00');
    expect(ids(r.events)).toEqual(['sunday']);
    expect(r.week?.kind).toBe('current');
    // Sunday 23:00: Sunday is over, so next week; the practice of today stays until midnight (E-188)
    r = startEvents([sunday, monday], '2026-11-22T23:00:00+01:00');
    expect(ids(r.events)).toEqual(['sunday', 'monday']);
    expect(r.overIds).toEqual(['sunday']);
    expect(r.firstPracticeId).toBe('monday');
    expect(r.week).toEqual({ kind: 'next', monday: '2026-11-23' });
    // Monday 00:30: that week has become this week
    r = startEvents([monday], '2026-11-23T00:30:00+01:00');
    expect(r.week).toEqual({ kind: 'current', monday: '2026-11-23' });
  });

  it('shows the next match day also when it is weeks ahead', () => {
    const far = event('far-match', 'MATCH_DAY', '2027-01-17T10:00');
    const r = startEvents([TUE, THU, far, event('farther', 'MATCH_DAY', '2027-01-24T10:00')], NOW);
    expect(ids(r.events)).toEqual(['tue', 'thu', 'far-match']);
    expect(r.matchDayId).toBe('far-match');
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
    r = startEvents([shared, one, two], NOW);
    expect(r.matchDayIds).toEqual(['match-3', 'match-2']);
  });

  it('shows the next match day before the practices when it comes first', () => {
    const r = startEvents([SUN_MATCH, NEXT_TUE, NEXT_THU], '2026-11-22T06:00:00+01:00');
    expect(ids(r.events)).toEqual(['sun-match', 'next-tue', 'next-thu']);
    expect(r.week?.kind).toBe('next');
  });

  it('works without a match day', () => {
    const r = startEvents([TUE, THU], NOW);
    expect(ids(r.events)).toEqual(['tue', 'thu']);
    expect(r.matchDayId).toBeNull();
  });

  it('shows a pinned event far ahead and drops it the day after it is over', () => {
    const r = startEvents([TUE, event('cup', 'OTHER', '2027-03-20T09:00', { pinned: true })], NOW);
    expect(ids(r.events)).toEqual(['tue', 'cup']);
    // Over, but still today (E-188)
    expect(startEvents([DINNER], '2026-12-11T20:31:00+01:00').overIds).toEqual(['dinner']);
    expect(ids(startEvents([DINNER], '2026-12-12T00:00:00+01:00').events)).toEqual([]);
  });

  it('shows a pinned event that is also the next match day or a practice of the week once', () => {
    const pinnedMatch = { ...SUN_MATCH, pinned: true };
    const pinnedThu = { ...THU, pinned: true };
    const r = startEvents([TUE, pinnedThu, pinnedMatch, NEXT_TUE], NOW);
    expect(ids(r.events)).toEqual(['tue', 'thu', 'sun-match']);
    expect(r.matchDayId).toBe('sun-match');
  });

  it('shows a pinned practice of a later week without changing the week', () => {
    const r = startEvents([TUE, { ...NEXT_THU, pinned: true }], NOW);
    expect(ids(r.events)).toEqual(['tue', 'next-thu']);
    expect(r.week?.kind).toBe('current');
    expect(r.firstPracticeId).toBe('tue');
  });

  it('leaves out cancelled events everywhere, also when pinned, and does not count them', () => {
    const cancelled = { status: 'CANCELLED' as const };
    const r = startEvents(
      [
        { ...TUE, ...cancelled },
        { ...THU, ...cancelled },
        { ...SUN_MATCH, ...cancelled },
        NEXT_TUE,
        NEXT_SAT_MATCH,
        { ...DINNER, ...cancelled },
      ],
      NOW,
    );
    // No practice is left this week, so next week; the cancelled match day makes way for the next one
    expect(ids(r.events)).toEqual(['next-tue', 'next-sat-match']);
    expect(r.week?.kind).toBe('next');
    expect(r.matchDayId).toBe('next-sat-match');
  });

  it('shows only the pinned event when there is neither practice nor match day', () => {
    const r = startEvents([DINNER], NOW);
    expect(ids(r.events)).toEqual(['dinner']);
    expect(r.week).toBeNull();
    expect(r.firstPracticeId).toBeNull();
  });

  it('keeps other events that are neither practices of the week nor pinned out', () => {
    const r = startEvents([TUE, event('party', 'OTHER', '2026-11-18T19:00')], NOW);
    expect(ids(r.events)).toEqual(['tue']);
  });
});

describe('unansweredIds (E-202)', () => {
  const answered = (status: string, preTraining?: string) =>
    ({ myResponse: { status, ...(preTraining ? { preTraining } : {}) } }) as Partial<EventSummary>;

  it('keeps only what the person has not answered yet', () => {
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
