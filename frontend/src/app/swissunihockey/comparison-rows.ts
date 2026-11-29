import type {
  ComparisonBalance,
  ComparisonCommonOpponent,
  ComparisonMatch,
  ComparisonSide,
} from '../api/types';
import { TEXTS } from '../core/texts';

/** One line of a comparison: the same figure of the own team and of the opponent. */
export interface ComparisonRow {
  key: string;
  label: string;
  own: string;
  opponent: string;
}

const t = TEXTS.comparison;

/** «5.2»: a figure per match with one decimal, «–» without matches. */
export function perMatch(total: number, matches: number): string {
  return matches > 0 ? (total / matches).toFixed(1) : t.none;
}

/** «+21», «0», «-3» */
export function difference(goalsFor: number, goalsAgainst: number): string {
  const d = goalsFor - goalsAgainst;
  return d > 0 ? `+${d}` : String(d);
}

function balance(b: ComparisonBalance): string {
  return b.matches > 0 ? t.balance(b.wins, b.draws, b.losses, b.goalsFor, b.goalsAgainst) : t.none;
}

function against(match: ComparisonMatch | null | undefined): string {
  return match ? t.resultAgainst(match.goalsFor, match.goalsAgainst, match.opponent) : t.none;
}

function row(
  key: string,
  label: string,
  own: ComparisonSide,
  opponent: ComparisonSide,
  value: (side: ComparisonSide) => string,
): ComparisonRow {
  return { key, label, own: value(own), opponent: value(opponent) };
}

/** The two rows of the league table side by side; «–» for a team that is not in the table. */
export function standingRows(own: ComparisonSide, opponent: ComparisonSide): ComparisonRow[] {
  const r = t.row;
  const of = (value: (s: NonNullable<ComparisonSide['standing']>) => string) => (side: ComparisonSide) =>
    side.standing ? value(side.standing) : t.none;
  return [
    row('rank', r.rank, own, opponent, of((s) => t.rank(s.rank))),
    row('points', r.points, own, opponent, of((s) => String(s.points))),
    row('matches', r.matches, own, opponent, of((s) => String(s.matches))),
    row('wins', r.wins, own, opponent, of((s) => String(s.wins))),
    row('draws', r.draws, own, opponent, of((s) => String(s.draws))),
    row('losses', r.losses, own, opponent, of((s) => String(s.losses))),
    row('goals', r.goals, own, opponent, of((s) => t.goals(s.goalsFor, s.goalsAgainst))),
    row('goal-difference', r.goalDifference, own, opponent, of((s) => difference(s.goalsFor, s.goalsAgainst))),
    row('points-per-match', r.pointsPerMatch, own, opponent, of((s) => perMatch(s.points, s.matches))),
  ];
}

/** The season at swiss unihockey, cup included: all, home and away, and the clearest results. */
export function balanceRows(own: ComparisonSide, opponent: ComparisonSide): ComparisonRow[] {
  const r = t.row;
  return [
    row('all', r.allBalance, own, opponent, (s) => balance(s.total)),
    row('home', r.homeBalance, own, opponent, (s) => balance(s.home)),
    row('away', r.awayBalance, own, opponent, (s) => balance(s.away)),
    row('highest-win', r.highestWin, own, opponent, (s) => against(s.highestWin)),
    row('highest-loss', r.highestLoss, own, opponent, (s) => against(s.highestLoss)),
  ];
}

/** Goals per match and per period; a period only one of the two has reports for shows «–» for the other. */
export function goalRows(own: ComparisonSide, opponent: ComparisonSide): ComparisonRow[] {
  const r = t.row;
  const rows = [
    row('goals-per-match', r.goalsPerMatch, own, opponent, (s) => perMatch(s.total.goalsFor, s.total.matches)),
    row('conceded-per-match', r.concededPerMatch, own, opponent, (s) =>
      perMatch(s.total.goalsAgainst, s.total.matches),
    ),
  ];
  const periods = Math.max(own.periods.length, opponent.periods.length);
  for (let i = 0; i < periods; i++) {
    rows.push(
      row(`period-${i + 1}`, r.period(i + 1), own, opponent, (s) => {
        const p = s.periods[i];
        return p ? t.goals(p.goalsFor, p.goalsAgainst) : t.none;
      }),
    );
  }
  return rows;
}

/** Who scores first and what becomes of it, and the penalties; all «–» for a team without reports. */
export function courseRows(own: ComparisonSide, opponent: ComparisonSide): ComparisonRow[] {
  const r = t.row;
  const first = (value: (f: ComparisonSide['firstGoal']) => string) => (side: ComparisonSide) =>
    side.firstGoal.matches > 0 ? value(side.firstGoal) : t.none;
  return [
    row('scored-first', r.scoredFirst, own, opponent, first((f) => t.of(f.scoredFirst, f.matches))),
    row('won-scoring-first', r.wonScoringFirst, own, opponent, first((f) =>
      f.scoredFirst > 0 ? t.of(f.wonScoringFirst, f.scoredFirst) : t.none,
    )),
    row('won-conceding-first', r.wonConcedingFirst, own, opponent, first((f) =>
      f.concededFirst > 0 ? t.of(f.wonConcedingFirst, f.concededFirst) : t.none,
    )),
    row('penalties', r.penalties, own, opponent, (s) => perMatch(s.penalties.count, s.penalties.matches)),
    row('penalty-minutes', r.penaltyMinutes, own, opponent, (s) =>
      perMatch(s.penalties.minutes, s.penalties.matches),
    ),
    row('opponent-penalties', r.opponentPenalties, own, opponent, (s) =>
      perMatch(s.penalties.opponentCount, s.penalties.matches),
    ),
  ];
}

/** One row per team both have played: «5:2 S» for each of their matches against it, the latest first. */
export function commonRows(common: ComparisonCommonOpponent[]): ComparisonRow[] {
  const results = (matches: ComparisonMatch[]) =>
    matches.map((m) => t.commonResult(m.goalsFor, m.goalsAgainst, t.outcomeShort[m.outcome])).join(', ');
  return common.map((c) => ({
    key: c.team,
    label: t.commonTeamRank(c.team, c.rank ?? null),
    own: results(c.own),
    opponent: results(c.opponent),
  }));
}

/** «Sieg 8:2 bei UH Talmatt»: what a letter of the form stands for. */
export function playedText(match: ComparisonMatch): string {
  return t.played(t.outcome[match.outcome], match.goalsFor, match.goalsAgainst, match.opponent, match.home);
}

/** «UHC Musterdorf – Team 1 6:3» as swiss unihockey lists it, from a match seen by `team`. */
export function pairing(match: ComparisonMatch, team: string): string {
  const [home, away] = match.home ? [team, match.opponent] : [match.opponent, team];
  const [homeGoals, awayGoals] = match.home
    ? [match.goalsFor, match.goalsAgainst]
    : [match.goalsAgainst, match.goalsFor];
  return `${t.pairing(home, away)} ${homeGoals}:${awayGoals}`;
}
