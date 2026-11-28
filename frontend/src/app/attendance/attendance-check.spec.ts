import { attendanceKey, changedEntries } from './attendance-check';

describe('attendanceKey', () => {
  it('writes the status in lowercase for data attributes and test IDs', () => {
    expect(attendanceKey('PRESENT')).toBe('present');
    expect(attendanceKey('ABSENT')).toBe('absent');
    expect(attendanceKey('EXCUSED')).toBe('excused');
  });
});

describe('changedEntries (PRS-04, E-154)', () => {
  it('sends everyone while nothing is stored', () => {
    expect(changedEntries(['anna', 'kim'], { anna: 'PRESENT', kim: 'ABSENT' }, {})).toEqual([
      { personId: 'anna', status: 'PRESENT' },
      { personId: 'kim', status: 'ABSENT' },
    ]);
  });

  it('sends only what this coach changed once a record exists, and players not stored yet', () => {
    const saved = { anna: 'PRESENT', kim: 'ABSENT' } as const;
    expect(
      changedEntries(
        ['anna', 'kim', 'lea'],
        { anna: 'PRESENT', kim: 'EXCUSED', lea: 'ABSENT' },
        saved,
      ),
    ).toEqual([
      { personId: 'kim', status: 'EXCUSED' },
      { personId: 'lea', status: 'ABSENT' },
    ]);
    expect(changedEntries(['anna', 'kim'], { ...saved }, saved)).toEqual([]);
  });
});
