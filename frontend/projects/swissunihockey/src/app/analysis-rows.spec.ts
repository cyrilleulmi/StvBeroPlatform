import type { AnalysisMatch, AnalysisSide } from '@stv/api/types';
import {
  balanceRows,
  commonRows,
  courseRows,
  difference,
  goalRows,
  pairing,
  perMatch,
  playedText,
  standingRows,
} from './analysis-rows';

function match(over: Partial<AnalysisMatch> = {}): AnalysisMatch {
  return {
    suMatchId: 1,
    startTime: '2026-11-07T13:00:00+01:00',
    opponent: 'UH Talmatt',
    home: false,
    goalsFor: 8,
    goalsAgainst: 2,
    outcome: 'WIN',
    ...over,
  };
}

function side(over: Partial<AnalysisSide> = {}): AnalysisSide {
  return {
    suTeamId: 1,
    name: 'Team 1',
    standing: { rank: 2, matches: 6, wins: 4, draws: 1, losses: 1, goalsFor: 31, goalsAgainst: 22, points: 9 },
    total: { matches: 6, wins: 4, draws: 1, losses: 1, goalsFor: 31, goalsAgainst: 22 },
    firstOfDay: { matches: 2, wins: 2, draws: 0, losses: 0, goalsFor: 12, goalsAgainst: 5 },
    secondOfDay: { matches: 2, wins: 0, draws: 1, losses: 1, goalsFor: 7, goalsAgainst: 9 },
    form: [],
    streak: null,
    highestWin: match({ opponent: 'STV Hügelwil', goalsFor: 7, goalsAgainst: 2 }),
    highestLoss: null,
    results: [],
    upcoming: [],
    reports: { matches: 6, withReport: 6 },
    scorers: [],
    periods: [
      { period: 1, goalsFor: 14, goalsAgainst: 10, matches: 6 },
      { period: 2, goalsFor: 17, goalsAgainst: 12, matches: 6 },
    ],
    firstGoal: { matches: 6, scoredFirst: 5, wonScoringFirst: 4, concededFirst: 1, wonConcedingFirst: 0, trailed: 2, wonTrailing: 1 },
    penalties: { matches: 6, count: 6, minutes: 12, opponentCount: 7, opponentMinutes: 14 },
    history: [],
    ...over,
  };
}

/** The figure of the analysed team and of the own team. */
const values = (rows: { key: string; team: string; own: string | null }[], key: string) => {
  const row = rows.find((r) => r.key === key)!;
  return [row.team, row.own];
};

describe('perMatch and difference', () => {
  it('shows one decimal and a dash without matches', () => {
    expect(perMatch(31, 6)).toBe('5.2');
    expect(perMatch(12, 6)).toBe('2.0');
    expect(perMatch(0, 0)).toBe('–');
  });

  it('signs the goal difference', () => {
    expect(difference(38, 17)).toBe('+21');
    expect(difference(14, 27)).toBe('-13');
    expect(difference(5, 5)).toBe('0');
  });
});

describe('standingRows', () => {
  it('puts the two rows of the table side by side', () => {
    const own = side({
      standing: { rank: 1, matches: 6, wins: 5, draws: 1, losses: 0, goalsFor: 38, goalsAgainst: 17, points: 11 },
    });
    const rows = standingRows(side(), own);
    expect(rows.map((r) => r.label)).toEqual([
      'Rang',
      'Punkte',
      'Spiele',
      'Siege',
      'Unentschieden',
      'Niederlagen',
      'Tore',
      'Tordifferenz',
      'Punkte pro Spiel',
    ]);
    expect(values(rows, 'rank')).toEqual(['2.', '1.']);
    expect(values(rows, 'goals')).toEqual(['31:22', '38:17']);
    expect(values(rows, 'goal-difference')).toEqual(['+9', '+21']);
    expect(values(rows, 'points-per-match')).toEqual(['1.5', '1.8']);
  });

  it('shows a dash for a team that is not in the table', () => {
    const rows = standingRows(side({ standing: null }), side());
    expect(rows.every((r) => r.team === '–')).toBe(true);
    expect(values(rows, 'points')).toEqual(['–', '9']);
  });

  it('has only the analysed team without the comparison', () => {
    const rows = standingRows(side(), null);
    expect(values(rows, 'rank')).toEqual(['2.', null]);
    expect(rows.every((r) => r.own === null)).toBe(true);
  });
});

describe('balanceRows', () => {
  it('shows the balance over all, the first and the second match of a day, and the clearest results', () => {
    const rows = balanceRows(side(), side({ highestWin: null, highestLoss: match({ goalsFor: 3, goalsAgainst: 9 }) }));
    expect(values(rows, 'all')[0]).toBe('4 S · 1 U · 1 N, 31:22');
    // Home and away are gone: a match day is at one place for all teams (E-201)
    expect(rows.map((r) => r.key)).toEqual(['all', 'first-of-day', 'second-of-day', 'highest-win', 'highest-loss']);
    expect(rows.map((r) => r.label).slice(1, 3)).toEqual(['1. Spiel des Tages', '2. Spiel des Tages']);
    expect(values(rows, 'first-of-day')[0]).toBe('2 S · 0 U · 0 N, 12:5');
    expect(values(rows, 'second-of-day')[0]).toBe('0 S · 1 U · 1 N, 7:9');
    expect(values(rows, 'highest-win')).toEqual(['7:2 gegen STV Hügelwil', '–']);
    expect(values(rows, 'highest-loss')).toEqual(['–', '3:9 gegen UH Talmatt']);
  });

  it('shows a dash for a team without matches', () => {
    const none = { matches: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0 };
    expect(values(balanceRows(side({ total: none }), side()), 'all')[0]).toBe('–');
    // No day with two matches
    expect(values(balanceRows(side({ firstOfDay: none, secondOfDay: none }), null), 'first-of-day')[0]).toBe('–');
  });
});

describe('goalRows', () => {
  it('shows goals per match and per period, with a dash where one team has fewer periods', () => {
    const own = side({
      periods: [
        { period: 1, goalsFor: 6, goalsAgainst: 4, matches: 3 },
        { period: 2, goalsFor: 7, goalsAgainst: 2, matches: 3 },
        { period: 3, goalsFor: 2, goalsAgainst: 0, matches: 1 },
      ],
    });
    const rows = goalRows(side(), own);
    expect(rows.map((r) => r.label)).toEqual([
      'Tore pro Spiel',
      'Gegentore pro Spiel',
      '1. Drittel',
      '2. Drittel',
      '3. Drittel',
    ]);
    expect(values(rows, 'goals-per-match')[0]).toBe('5.2');
    expect(values(rows, 'conceded-per-match')[0]).toBe('3.7');
    // With the matches that had the period: the third one only one (E-201)
    expect(values(rows, 'period-1')).toEqual(['14:10 (6 Spiele)', '6:4 (3 Spiele)']);
    expect(values(rows, 'period-3')).toEqual(['–', '2:0 (1 Spiel)']);
  });

  it('has the periods of the analysed team alone without the comparison', () => {
    const rows = goalRows(side(), null);
    expect(rows.map((r) => r.key)).toEqual(['goals-per-match', 'conceded-per-match', 'period-1', 'period-2']);
    expect(values(rows, 'period-2')).toEqual(['17:12 (6 Spiele)', null]);
  });
});

describe('courseRows', () => {
  it('counts first goals and what became of them, and penalties per match', () => {
    const rows = courseRows(side(), side());
    expect(values(rows, 'scored-first')[0]).toBe('5 von 6');
    // Over all matches with a report, without a short form beside it (E-200)
    expect(values(rows, 'won-scoring-first')[0]).toBe('4 von 6 Spielen');
    expect(values(rows, 'won-conceding-first')[0]).toBe('0 von 6 Spielen');
    // Behind twice, once after leading first: more than the matches it conceded first
    expect(values(rows, 'won-trailing')[0]).toBe('1 von 6 Spielen');
    expect(values(rows, 'penalties')[0]).toBe('1.0');
    expect(values(rows, 'penalty-minutes')[0]).toBe('2.0');
    expect(values(rows, 'opponent-penalties')[0]).toBe('1.2');
  });

  it('shows dashes for a team without reports', () => {
    const without = side({
      firstGoal: { matches: 0, scoredFirst: 0, wonScoringFirst: 0, concededFirst: 0, wonConcedingFirst: 0, trailed: 0, wonTrailing: 0 },
      penalties: { matches: 0, count: 0, minutes: 0, opponentCount: 0, opponentMinutes: 0 },
    });
    expect(courseRows(without, side()).every((r) => r.team === '–')).toBe(true);
    expect(courseRows(without, null).every((r) => r.own === null)).toBe(true);
  });

  it('counts over all matches also where the team never conceded first or never was behind', () => {
    const always = side({
      firstGoal: { matches: 4, scoredFirst: 4, wonScoringFirst: 3, concededFirst: 0, wonConcedingFirst: 0, trailed: 0, wonTrailing: 0 },
    });
    expect(values(courseRows(always, side()), 'won-conceding-first')[0]).toBe('0 von 4 Spielen');
    expect(values(courseRows(always, side()), 'won-trailing')[0]).toBe('0 von 4 Spielen');
  });
});

describe('commonRows', () => {
  it('lists the results of both against a team, with its rank', () => {
    const rows = commonRows([
      {
        name: 'UHC Waldberg',
        rank: 5,
        team: [match({ goalsFor: 3, goalsAgainst: 7, outcome: 'LOSS' })],
        own: [match({ goalsFor: 5, goalsAgainst: 2 }), match({ goalsFor: 1, goalsAgainst: 1, outcome: 'DRAW' })],
      },
      { name: 'Cupgegner', rank: null, team: [match()], own: [match()] },
    ]);
    expect(rows[0]).toEqual({ key: 'UHC Waldberg', label: 'UHC Waldberg (5.)', team: '3:7 N', own: '5:2 S, 1:1 U' });
    expect(rows[1].label).toBe('Cupgegner');
  });
});

describe('playedText and pairing', () => {
  it('says what a letter of the form stands for', () => {
    expect(playedText(match())).toBe('Sieg 8:2 bei UH Talmatt');
    expect(playedText(match({ home: true, outcome: 'LOSS', goalsFor: 1, goalsAgainst: 4 }))).toBe(
      'Niederlage 1:4 gegen UH Talmatt',
    );
  });

  it('writes a match as swiss unihockey lists it: home team first', () => {
    expect(pairing(match(), 'UHC Musterdorf')).toBe('UH Talmatt – UHC Musterdorf 2:8');
    expect(pairing(match({ home: true }), 'UHC Musterdorf')).toBe('UHC Musterdorf – UH Talmatt 8:2');
  });
});
