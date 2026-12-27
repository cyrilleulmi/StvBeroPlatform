import type { AnalysisBalance, AnalysisCommonOpponent, AnalysisMatch, AnalysisSide } from '@stv/api/types';
import { TEXTS } from '@stv/core/texts';

/**
 * One line of an analysis: a figure of the analysed team and, with the comparison on, the same figure of the own
 * team (`null` without it).
 */
export interface AnalysisRow {
  key: string;
  label: string;
  team: string;
  own: string | null;
}

const t = TEXTS.analysis;

/** «5.2»: a figure per match with one decimal, «–» without matches. */
export function perMatch(total: number, matches: number): string {
  return matches > 0 ? (total / matches).toFixed(1) : t.none;
}

/** «+21», «0», «-3» */
export function difference(goalsFor: number, goalsAgainst: number): string {
  const d = goalsFor - goalsAgainst;
  return d > 0 ? `+${d}` : String(d);
}

function balance(b: AnalysisBalance): string {
  return b.matches > 0 ? t.balance(b.wins, b.draws, b.losses, b.goalsFor, b.goalsAgainst) : t.none;
}

function against(match: AnalysisMatch | null | undefined): string {
  return match ? t.resultAgainst(match.goalsFor, match.goalsAgainst, match.opponent) : t.none;
}

function row(
  key: string,
  label: string,
  team: AnalysisSide,
  own: AnalysisSide | null,
  value: (side: AnalysisSide) => string,
): AnalysisRow {
  return { key, label, team: value(team), own: own ? value(own) : null };
}

/** The row of the league table; «–» for a team that is not in one. */
export function standingRows(team: AnalysisSide, own: AnalysisSide | null): AnalysisRow[] {
  const r = t.row;
  const of = (value: (s: NonNullable<AnalysisSide['standing']>) => string) => (side: AnalysisSide) =>
    side.standing ? value(side.standing) : t.none;
  return [
    row('rank', r.rank, team, own, of((s) => t.rank(s.rank))),
    row('points', r.points, team, own, of((s) => String(s.points))),
    row('matches', r.matches, team, own, of((s) => String(s.matches))),
    row('wins', r.wins, team, own, of((s) => String(s.wins))),
    row('draws', r.draws, team, own, of((s) => String(s.draws))),
    row('losses', r.losses, team, own, of((s) => String(s.losses))),
    row('goals', r.goals, team, own, of((s) => t.goals(s.goalsFor, s.goalsAgainst))),
    row('goal-difference', r.goalDifference, team, own, of((s) => difference(s.goalsFor, s.goalsAgainst))),
    row('points-per-match', r.pointsPerMatch, team, own, of((s) => perMatch(s.points, s.matches))),
  ];
}

/**
 * The matches of the time span: all, the first and the second match of the days with more than one (the lower
 * leagues play two on a match day, so home and away say nothing, E-201), and the clearest results.
 */
export function balanceRows(team: AnalysisSide, own: AnalysisSide | null): AnalysisRow[] {
  const r = t.row;
  return [
    row('all', r.allBalance, team, own, (s) => balance(s.total)),
    row('first-of-day', r.firstOfDay, team, own, (s) => balance(s.firstOfDay)),
    row('second-of-day', r.secondOfDay, team, own, (s) => balance(s.secondOfDay)),
    row('highest-win', r.highestWin, team, own, (s) => against(s.highestWin)),
    row('highest-loss', r.highestLoss, team, own, (s) => against(s.highestLoss)),
  ];
}

/**
 * Goals per match and per period, with the matches that had the period: a third one mostly only the cup matches
 * (E-201). A period only one of the two has reports for shows «–» for the other.
 */
export function goalRows(team: AnalysisSide, own: AnalysisSide | null): AnalysisRow[] {
  const r = t.row;
  const rows = [
    row('goals-per-match', r.goalsPerMatch, team, own, (s) => perMatch(s.total.goalsFor, s.total.matches)),
    row('conceded-per-match', r.concededPerMatch, team, own, (s) =>
      perMatch(s.total.goalsAgainst, s.total.matches),
    ),
  ];
  const periods = Math.max(team.periods.length, own?.periods.length ?? 0);
  for (let i = 0; i < periods; i++) {
    rows.push(
      row(`period-${i + 1}`, r.period(i + 1), team, own, (s) => {
        const p = s.periods[i];
        return p ? t.periodGoals(p.goalsFor, p.goalsAgainst, p.matches) : t.none;
      }),
    );
  }
  return rows;
}

/** Who scores first and what becomes of it, and the penalties; all «–» for a team without reports. */
export function courseRows(team: AnalysisSide, own: AnalysisSide | null): AnalysisRow[] {
  const r = t.row;
  const first = (value: (f: AnalysisSide['firstGoal']) => string) => (side: AnalysisSide) =>
    side.firstGoal.matches > 0 ? value(side.firstGoal) : t.none;
  return [
    row('scored-first', r.scoredFirst, team, own, first((f) => t.of(f.scoredFirst, f.matches))),
    // Each over all matches with a report; the count over the matches it is about confused (E-200)
    row('won-scoring-first', r.wonScoringFirst, team, own, first((f) =>
      t.ofMatches(f.wonScoringFirst, f.matches),
    )),
    row('won-conceding-first', r.wonConcedingFirst, team, own, first((f) =>
      t.ofMatches(f.wonConcedingFirst, f.matches),
    )),
    // Behind at any time, not only after the first goal: a lead that turned and turned again counts too
    row('won-trailing', r.wonTrailing, team, own, first((f) => t.ofMatches(f.wonTrailing, f.matches))),
    row('penalties', r.penalties, team, own, (s) => perMatch(s.penalties.count, s.penalties.matches)),
    row('penalty-minutes', r.penaltyMinutes, team, own, (s) =>
      perMatch(s.penalties.minutes, s.penalties.matches),
    ),
    row('opponent-penalties', r.opponentPenalties, team, own, (s) =>
      perMatch(s.penalties.opponentCount, s.penalties.matches),
    ),
  ];
}

/** One row per team both have played: «5:2 S» for each of their matches against it, the latest first. */
export function commonRows(common: AnalysisCommonOpponent[]): AnalysisRow[] {
  const results = (matches: AnalysisMatch[]) =>
    matches.map((m) => t.commonResult(m.goalsFor, m.goalsAgainst, t.outcomeShort[m.outcome])).join(', ');
  return common.map((c) => ({
    key: c.name,
    label: t.commonTeamRank(c.name, c.rank ?? null),
    team: results(c.team),
    own: results(c.own),
  }));
}

/** «Sieg 8:2 bei UH Talmatt»: what a letter of the form stands for. */
export function playedText(match: AnalysisMatch): string {
  return t.played(t.outcome[match.outcome], match.goalsFor, match.goalsAgainst, match.opponent, match.home);
}

/** «UHC Musterdorf – Team 1 6:3» as swiss unihockey lists it, from a match seen by `team`. */
export function pairing(match: AnalysisMatch, team: string): string {
  const [home, away] = match.home ? [team, match.opponent] : [match.opponent, team];
  const [homeGoals, awayGoals] = match.home
    ? [match.goalsFor, match.goalsAgainst]
    : [match.goalsAgainst, match.goalsFor];
  return `${t.pairing(home, away)} ${homeGoals}:${awayGoals}`;
}
