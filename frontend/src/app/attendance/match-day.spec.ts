import { describe, expect, it } from 'vitest';
import { resultOpen } from './match-day';

describe('resultOpen (AUF-15, E-178)', () => {
  const start = '2026-11-22T09:30:00+01:00';

  it('is closed before the match has started', () => {
    expect(resultOpen(start, '2026-11-22T09:29:00+01:00')).toBe(false);
    expect(resultOpen(start, '2026-11-16T06:00:00+01:00')).toBe(false);
  });

  it('opens at the start and stays open after the match day', () => {
    expect(resultOpen(start, '2026-11-22T09:30:00+01:00')).toBe(true);
    expect(resultOpen(start, '2026-11-23T08:00:00+01:00')).toBe(true);
  });
});
