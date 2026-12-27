import { rangeFromQuery, rangeQuery, withKind } from './analysis-range';

describe('rangeFromQuery', () => {
  it('is the last ten matches without a choice', () => {
    expect(rangeFromQuery(undefined, undefined)).toEqual({ kind: 'MATCHES', count: 10 });
    expect(rangeFromQuery('spiele', undefined)).toEqual({ kind: 'MATCHES', count: 10 });
    // An unknown word counts as the matches
    expect(rangeFromQuery('wochen', '4')).toEqual({ kind: 'MATCHES', count: 4 });
  });

  it('reads matches, seasons and only this season', () => {
    expect(rangeFromQuery(undefined, '25')).toEqual({ kind: 'MATCHES', count: 25 });
    expect(rangeFromQuery('saisons', undefined)).toEqual({ kind: 'SEASONS', count: 2 });
    expect(rangeFromQuery('saisons', '3')).toEqual({ kind: 'SEASONS', count: 3 });
    // Only this season has no count
    expect(rangeFromQuery('saison', '4')).toEqual({ kind: 'SEASON', count: 1 });
  });

  it('brings a count out of range into it and ignores what is no whole number', () => {
    expect(rangeFromQuery(undefined, '0')).toEqual({ kind: 'MATCHES', count: 1 });
    expect(rangeFromQuery(undefined, '-3')).toEqual({ kind: 'MATCHES', count: 1 });
    expect(rangeFromQuery(undefined, '500')).toEqual({ kind: 'MATCHES', count: 50 });
    expect(rangeFromQuery('saisons', '9')).toEqual({ kind: 'SEASONS', count: 5 });
    expect(rangeFromQuery(undefined, 'viele')).toEqual({ kind: 'MATCHES', count: 10 });
    expect(rangeFromQuery(undefined, '2.5')).toEqual({ kind: 'MATCHES', count: 10 });
    expect(rangeFromQuery(undefined, '')).toEqual({ kind: 'MATCHES', count: 10 });
  });
});

describe('rangeQuery', () => {
  it('leaves out what is the default', () => {
    expect(rangeQuery({ kind: 'MATCHES', count: 10 })).toEqual({ zeitraum: null, anzahl: null });
    expect(rangeQuery({ kind: 'MATCHES', count: 20 })).toEqual({ zeitraum: null, anzahl: 20 });
    expect(rangeQuery({ kind: 'SEASONS', count: 2 })).toEqual({ zeitraum: 'saisons', anzahl: null });
    expect(rangeQuery({ kind: 'SEASONS', count: 4 })).toEqual({ zeitraum: 'saisons', anzahl: 4 });
    expect(rangeQuery({ kind: 'SEASON', count: 1 })).toEqual({ zeitraum: 'saison', anzahl: null });
  });

  it('reads back what it wrote', () => {
    for (const choice of [
      { kind: 'MATCHES', count: 10 },
      { kind: 'MATCHES', count: 7 },
      { kind: 'SEASONS', count: 2 },
      { kind: 'SEASONS', count: 5 },
      { kind: 'SEASON', count: 1 },
    ] as const) {
      const query = rangeQuery(choice);
      expect(rangeFromQuery(query.zeitraum ?? undefined, query.anzahl?.toString())).toEqual(choice);
    }
  });
});

describe('withKind', () => {
  it('starts another kind with its own default count', () => {
    expect(withKind('MATCHES')).toEqual({ kind: 'MATCHES', count: 10 });
    expect(withKind('SEASONS')).toEqual({ kind: 'SEASONS', count: 2 });
    expect(withKind('SEASON')).toEqual({ kind: 'SEASON', count: 1 });
  });
});
