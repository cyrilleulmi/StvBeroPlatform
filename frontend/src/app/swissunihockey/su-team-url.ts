/** Address of a team at swissunihockey.ch (SUH-16). */
export function suTeamUrl(suTeamId: number): string {
  return `https://www.swissunihockey.ch/de/team-detail/?team_id=${suTeamId}`;
}
