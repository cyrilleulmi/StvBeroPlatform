import { TEXTS } from '../core/texts';
import { eventTitle, isOver, pinnedNow, teamsLine } from './event-markers';

const NOW = '2026-11-20T12:00:00+01:00';
const pinned = { pinned: true, status: 'PLANNED' as const, end: '2026-11-27T21:00:00+01:00' };

describe('event markers (E-160)', () => {
  it('shows «Angeheftet» only while the event is planned and not over (TER-26)', () => {
    expect(pinnedNow(pinned, NOW)).toBe(true);
    expect(pinnedNow({ ...pinned, pinned: false }, NOW)).toBe(false);
    expect(pinnedNow({ ...pinned, status: 'CANCELLED' }, NOW)).toBe(false);
    expect(pinnedNow({ ...pinned, end: '2026-11-20T11:00:00+01:00' }, NOW)).toBe(false);
  });

  it('knows when an event is over; without a clock it is not (E-188)', () => {
    expect(isOver({ end: '2026-11-20T11:00:00+01:00' }, NOW)).toBe(true);
    expect(isOver({ end: NOW }, NOW)).toBe(true);
    expect(isOver({ end: '2026-11-20T12:01:00+01:00' }, NOW)).toBe(false);
    expect(isOver({ end: '2026-11-20T11:00:00+01:00' }, undefined)).toBe(false);
  });

  it('titles what is voluntary for the person «Freiwillig: …» (TER-17, E-195)', () => {
    expect(eventTitle({ title: 'Training', myParticipation: 'OPTIONAL' })).toBe('Freiwillig: Training');
    expect(eventTitle({ title: 'Training', myParticipation: 'EXPECTED' })).toBe('Training');
    // Coaches and admins who look at the event of another team have no participation
    expect(eventTitle({ title: 'Spieltag' })).toBe('Spieltag');
  });

  it('names the teams invited without obligation as such (TER-17)', () => {
    const teams = [
      { id: 'a', name: 'Team 1' },
      { id: 'b', name: 'Team 2' },
    ];
    expect(teamsLine({ teams, optionalTeamIds: ['b'] } as Parameters<typeof teamsLine>[0])).toBe(
      TEXTS.events.joinTeams(['Team 1', TEXTS.participation.optionalTeam('Team 2')]),
    );
    expect(teamsLine({ teams } as Parameters<typeof teamsLine>[0])).toBe(
      TEXTS.events.joinTeams(['Team 1', 'Team 2']),
    );
  });
});
