import { TEXTS } from '../core/texts';
import { choosesRole, eventTitle, isOver, pinnedNow, teamsLine } from './event-markers';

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

  const practice = (...ids: string[]) => ({
    title: 'Training',
    type: 'PRACTICE' as const,
    teams: ids.map((id) => ({ id, name: `Team ${id}` })),
  });
  const role = (id: string, teamRole: 'PLAYER' | 'COACH') => ({ team: { id, name: `Team ${id}` }, teamRole });

  it('titles what is voluntary for the person «Freiwillig: …» (TER-17, E-195)', () => {
    expect(eventTitle({ ...practice('1'), myParticipation: 'OPTIONAL' })).toBe('Freiwillig: Training');
    expect(eventTitle({ ...practice('1'), myParticipation: 'EXPECTED' })).toBe('Training');
    // Coaches and admins who look at the event of another team have no participation
    expect(eventTitle({ title: 'Spieltag', type: 'MATCH_DAY', teams: [] })).toBe('Spieltag');
  });

  it('titles a practice «Coaching: …» for who plays and coaches and only coaches there (TER-37, E-198)', () => {
    // Plays in Team 1, coaches Team 2
    const both = [role('1', 'PLAYER'), role('2', 'COACH')];
    expect(eventTitle(practice('2'), both)).toBe('Coaching: Training');
    expect(eventTitle(practice('2', '3'), both)).toBe('Coaching: Training');
    // Plays in a team of the practice: no mark
    expect(eventTitle(practice('1'), both)).toBe('Training');
    expect(eventTitle(practice('1', '2'), both)).toBe('Training');
    // Player and coach of the same team
    expect(eventTitle(practice('2'), [...both, role('2', 'PLAYER')])).toBe('Training');
    // Only a coach: every practice is coaching, no mark
    expect(eventTitle(practice('2'), [role('2', 'COACH')])).toBe('Training');
    // Not a practice
    expect(eventTitle({ ...practice('2'), title: 'Spieltag', type: 'MATCH_DAY' }, both)).toBe('Spieltag');
    // Before «Freiwillig: »: she comes as the coach
    expect(eventTitle({ ...practice('2'), myParticipation: 'OPTIONAL' }, both)).toBe('Coaching: Training');
    // Her own team is invited without obligation, the coached one is expected: coaching too (E-199)
    expect(eventTitle({ ...practice('1', '2'), optionalTeamIds: ['1'] }, both)).toBe('Coaching: Training');
    // Her own team is expected, the coached one voluntary: she plays
    expect(eventTitle({ ...practice('1', '2'), optionalTeamIds: ['2'] }, both)).toBe('Training');
  });

  it('asks as which with «dabei» who plays and coaches in a practice (ANM-33, E-199)', () => {
    const both = [role('1', 'PLAYER'), role('2', 'COACH')];
    expect(choosesRole(practice('1', '2'), both)).toBe(true);
    // Player and coach of the same team
    expect(choosesRole(practice('2'), [role('2', 'PLAYER'), role('2', 'COACH')])).toBe(true);
    // Only one of the two in this practice
    expect(choosesRole(practice('1'), both)).toBe(false);
    expect(choosesRole(practice('2'), both)).toBe(false);
    // Not a practice, and nobody without memberships
    expect(choosesRole({ ...practice('1', '2'), type: 'MATCH_DAY' }, both)).toBe(false);
    expect(choosesRole(practice('1', '2'))).toBe(false);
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
