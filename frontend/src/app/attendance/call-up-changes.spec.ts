import type { CallUp } from '../api/types';
import { changeOf, changedNames, countWith, shownCalledUp, withWish } from './call-up-changes';

function entry(id: string, firstName: string, calledUp: boolean) {
  return {
    person: { id, firstName, lastName: 'Muster' },
    response: { status: 'ATTENDING' },
    calledUp,
  };
}

const CALL_UP = {
  eventId: 'e',
  status: 'PUBLISHED',
  calledUpCount: 2,
  groups: [
    {
      groupId: 'l1',
      type: 'LINE',
      name: 'Linie 1',
      entries: [entry('anna', 'Anna', true), entry('kim', 'Kim', false)],
    },
    // A player in two groups is named once
    {
      groupId: 'l2',
      type: 'LINE',
      name: 'Linie 2',
      entries: [entry('lea', 'Lea', true), entry('kim', 'Kim', false)],
    },
  ],
  warnings: [],
} as unknown as CallUp;

describe('changes to a published call-up (E-152)', () => {
  it('keeps only wishes that differ from what is stored', () => {
    let pending = withWish({}, 'kim', false, true);
    expect(pending).toEqual({ kim: true });
    pending = withWish(pending, 'anna', true, false);
    expect(pending).toEqual({ kim: true, anna: false });
    // Ticking Kim off again is no change any more
    pending = withWish(pending, 'kim', false, false);
    expect(pending).toEqual({ anna: false });
  });

  it('shows the wish, otherwise what is stored', () => {
    expect(shownCalledUp({ anna: false }, 'anna', true)).toBe(false);
    expect(shownCalledUp({ anna: false }, 'lea', true)).toBe(true);
    expect(shownCalledUp({}, 'kim', false)).toBe(false);
  });

  it('sends the players to add and to remove (E-151)', () => {
    expect(changeOf({ kim: true, anna: false })).toEqual({ add: ['kim'], remove: ['anna'] });
    expect(changeOf({})).toEqual({ add: [], remove: [] });
  });

  it('names who is added and who is removed, each once, and counts with the changes', () => {
    expect(changedNames(CALL_UP, { kim: true, anna: false, lea: false })).toEqual({
      added: ['Kim Muster'],
      removed: ['Anna Muster', 'Lea Muster'],
    });
    expect(countWith(CALL_UP, { kim: true, anna: false, lea: false })).toBe(1);
    expect(countWith(CALL_UP, {})).toBe(2);
  });
});
