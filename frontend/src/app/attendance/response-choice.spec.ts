import { describe, expect, it } from 'vitest';
import {
  choiceInput,
  chosenKey,
  declineNotifies,
  isMaybe,
  lateCancellationAhead,
  maybeChoices,
  onBehalfChoices,
  preTrainingOpen,
  responseChoices,
} from './response-choice';

describe('responseChoices (ANM-08, ANM-14)', () => {
  it('offers three choices for an event without a pre-training', () => {
    expect(responseChoices(false).map((c) => c.key)).toEqual(['attending', 'declined', 'maybe']);
  });

  it('offers four for a practice with a pre-training, in the order of the square', () => {
    expect(responseChoices(true).map((c) => c.key)).toEqual([
      'with-pre-training',
      'practice-only',
      'declined',
      'maybe',
    ]);
  });

  it('sends the pre-training with «dabei» only (ANM-15)', () => {
    const [withPre, only, declined, maybe] = responseChoices(true);
    expect(choiceInput(withPre)).toEqual({ status: 'ATTENDING', preTraining: 'ATTENDING' });
    expect(choiceInput(only)).toEqual({ status: 'ATTENDING', preTraining: 'DECLINED' });
    expect(choiceInput(declined)).toEqual({ status: 'DECLINED' });
    // «vielleicht» at both says so for the pre-training too, so that an earlier «ohne Vortraining» goes (E-191)
    expect(choiceInput(maybe)).toEqual({ status: 'MAYBE', preTraining: 'MAYBE' });
    expect(choiceInput(responseChoices(false)[0])).toEqual({ status: 'ATTENDING' });
    expect(choiceInput(responseChoices(false)[2])).toEqual({ status: 'MAYBE' });
  });
});

describe('«vielleicht» at a practice with a pre-training (E-191)', () => {
  it('stands for both, only the pre-training or only the practice', () => {
    expect(maybeChoices().map((c) => [c.key, choiceInput(c)])).toEqual([
      ['maybe', { status: 'MAYBE', preTraining: 'MAYBE' }],
      // Only the pre-training: «dabei» at the practice
      ['maybe-pre-training', { status: 'ATTENDING', preTraining: 'MAYBE' }],
      // Only the practice: not at the pre-training
      ['maybe-practice', { status: 'MAYBE', preTraining: 'DECLINED' }],
    ]);
    expect(maybeChoices().every((c) => c.kind === 'maybe')).toBe(true);
  });

  it('is told apart in the response the API gives back', () => {
    expect(chosenKey({ status: 'ATTENDING', preTraining: 'MAYBE' })).toBe('maybe-pre-training');
    expect(chosenKey({ status: 'MAYBE', preTraining: 'DECLINED' })).toBe('maybe-practice');
    expect(chosenKey({ status: 'MAYBE', preTraining: 'MAYBE' })).toBe('maybe');
    expect(preTrainingOpen({ status: 'ATTENDING', preTraining: 'MAYBE' })).toBe(false);
    expect(['maybe', 'maybe-pre-training', 'maybe-practice'].every((k) => isMaybe(k as 'maybe'))).toBe(true);
    expect(isMaybe('practice-only')).toBe(false);
    expect(isMaybe(null)).toBe(false);
  });

  it('the dialog on behalf offers all six answers (ANM-16)', () => {
    expect(onBehalfChoices(true).map((c) => c.key)).toEqual([
      'with-pre-training',
      'practice-only',
      'declined',
      'maybe',
      'maybe-pre-training',
      'maybe-practice',
    ]);
    expect(onBehalfChoices(false).map((c) => c.key)).toEqual(['attending', 'declined', 'maybe']);
  });
});

describe('chosenKey (ANM-14)', () => {
  it('is the status for an event without a pre-training', () => {
    expect(chosenKey({ status: 'ATTENDING' })).toBe('attending');
    expect(chosenKey({ status: 'DECLINED' })).toBe('declined');
    expect(chosenKey({ status: 'MAYBE' })).toBe('maybe');
    expect(chosenKey({ status: 'PENDING' })).toBeNull();
  });

  it('tells «dabei» with the pre-training from «dabei» without it', () => {
    expect(chosenKey({ status: 'ATTENDING', preTraining: 'ATTENDING' })).toBe('with-pre-training');
    expect(chosenKey({ status: 'ATTENDING', preTraining: 'DECLINED' })).toBe('practice-only');
    expect(chosenKey({ status: 'DECLINED', preTraining: 'DECLINED' })).toBe('declined');
    expect(chosenKey({ status: 'MAYBE', preTraining: 'MAYBE' })).toBe('maybe');
    expect(chosenKey({ status: 'PENDING', preTraining: 'PENDING' })).toBeNull();
  });

  it('has no choice while «dabei» has not said whether with the pre-training', () => {
    const open = { status: 'ATTENDING', preTraining: 'PENDING' } as const;
    expect(chosenKey(open)).toBeNull();
    expect(preTrainingOpen(open)).toBe(true);
    expect(preTrainingOpen({ status: 'ATTENDING', preTraining: 'ATTENDING' })).toBe(false);
    expect(preTrainingOpen({ status: 'ATTENDING' })).toBe(false);
    expect(preTrainingOpen({ status: 'PENDING', preTraining: 'PENDING' })).toBe(false);
  });
});

describe('declineNotifies (BEN-02, BEN-04, E-156)', () => {
  const deadline = '2026-11-17T06:30:00+01:00';
  it('is a late cancellation from «dabei» once the deadline has passed', () => {
    expect(declineNotifies('ATTENDING', '2026-11-17T06:30:00+01:00', deadline, false)).toBe(true);
    expect(declineNotifies('ATTENDING', '2026-11-17T06:29:00+01:00', deadline, false)).toBe(false);
    expect(declineNotifies('MAYBE', '2026-11-17T07:00:00+01:00', deadline, false)).toBe(false);
    expect(declineNotifies('PENDING', '2026-11-17T07:00:00+01:00', deadline, false)).toBe(false);
    expect(declineNotifies('ATTENDING', undefined, deadline, false)).toBe(false);
  });

  it('always notifies for a called-up player, unless she has declined already', () => {
    expect(declineNotifies('PENDING', '2026-11-16T06:00:00+01:00', deadline, true)).toBe(true);
    expect(declineNotifies('MAYBE', undefined, null, true)).toBe(true);
    expect(declineNotifies('DECLINED', '2026-11-17T07:00:00+01:00', deadline, true)).toBe(false);
  });
});

describe('lateCancellationAhead (ANM-10, E-180)', () => {
  const deadline = '2026-11-17T06:30:00+01:00';
  it('is said to someone «dabei» once the deadline has passed', () => {
    expect(lateCancellationAhead('ATTENDING', '2026-11-17T06:30:00+01:00', deadline)).toBe(true);
    expect(lateCancellationAhead('ATTENDING', '2026-11-17T06:29:00+01:00', deadline)).toBe(false);
  });
  it('is not said to the others, nor without a deadline or «now»', () => {
    expect(lateCancellationAhead('MAYBE', '2026-11-18T06:30:00+01:00', deadline)).toBe(false);
    expect(lateCancellationAhead('PENDING', '2026-11-18T06:30:00+01:00', deadline)).toBe(false);
    expect(lateCancellationAhead('ATTENDING', undefined, deadline)).toBe(false);
    expect(lateCancellationAhead('ATTENDING', '2026-11-18T06:30:00+01:00', null)).toBe(false);
  });
});
