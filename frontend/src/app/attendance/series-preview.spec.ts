import { describe, expect, it } from 'vitest';
import { exceptionErrors } from './series-preview';

describe('exceptionErrors (TER-07, E-183)', () => {
  it('accepts a complete exception, also of one day', () => {
    expect(exceptionErrors({ from: '2026-11-30', until: '2026-11-30', reason: 'Hallenputz' })).toEqual({});
  });

  it('names every missing field at the field', () => {
    expect(Object.keys(exceptionErrors({ from: '', until: '', reason: ' ' }))).toEqual(['from', 'until', 'reason']);
  });

  it('refuses an end before the start', () => {
    expect(exceptionErrors({ from: '2026-12-06', until: '2026-11-30', reason: 'x' })).toEqual({
      until: 'Das Ende muss nach dem Beginn liegen.',
    });
  });
});
