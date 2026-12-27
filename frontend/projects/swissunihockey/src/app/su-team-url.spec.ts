import { suTeamIdFrom, suTeamUrl } from './su-team-url';

describe('suTeamIdFrom', () => {
  it('takes a team ID as typed', () => {
    expect(suTeamIdFrom('428535')).toBe(428535);
    expect(suTeamIdFrom('  900011 ')).toBe(900011);
  });

  it('finds the team ID in a link of swissunihockey.ch', () => {
    expect(suTeamIdFrom('https://www.swissunihockey.ch/de/team-detail/?team_id=428535')).toBe(428535);
    expect(suTeamIdFrom(suTeamUrl(900011))).toBe(900011);
    // Among other parameters, in any case of the letters
    expect(
      suTeamIdFrom('https://www.swissunihockey.ch/de/league-group-detail/?league=3&game_class=11&team_id=429494&x=1'),
    ).toBe(429494);
    expect(suTeamIdFrom('swissunihockey.ch/de/team-detail/?TEAM_ID=17')).toBe(17);
  });

  it('is null for anything without a team ID', () => {
    expect(suTeamIdFrom('')).toBeNull();
    expect(suTeamIdFrom('UHC Musterdorf')).toBeNull();
    expect(suTeamIdFrom('https://www.swissunihockey.ch/de/team-detail/')).toBeNull();
    expect(suTeamIdFrom('https://www.swissunihockey.ch/de/game-detail/?game_id=1073873')).toBeNull();
    // Another parameter that only ends like it
    expect(suTeamIdFrom('https://example.org/?home_team_id=12')).toBeNull();
    expect(suTeamIdFrom('12a')).toBeNull();
    expect(suTeamIdFrom('-5')).toBeNull();
    expect(suTeamIdFrom('0')).toBeNull();
    // Too large for the interface
    expect(suTeamIdFrom('99999999999')).toBeNull();
  });
});
