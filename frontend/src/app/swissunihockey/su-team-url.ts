/** Address of a team at swissunihockey.ch (SUH-16). */
export function suTeamUrl(suTeamId: number): string {
  return `https://www.swissunihockey.ch/de/team-detail/?team_id=${suTeamId}`;
}

/** The largest team ID the API takes (a 32-bit number). */
const MAX_ID = 2_147_483_647;

/**
 * The team ID in what someone typed or pasted (SUH-17): the number itself («428535») or a link of swissunihockey.ch
 * that names the team («…/team-detail/?team_id=428535»). `null` if there is none.
 */
export function suTeamIdFrom(input: string): number | null {
  const text = input.trim();
  const digits = /^\d+$/.test(text) ? text : (/[?&#;]team_id=(\d+)(?!\d)/i.exec(text)?.[1] ?? null);
  if (!digits) return null;
  const id = Number(digits);
  return id >= 1 && id <= MAX_ID ? id : null;
}
