import { absenceErrors } from './absence-form';
import { TEXTS } from '../core/texts';

const s = TEXTS.absences;
const draft = { from: '2026-12-14', to: '2026-12-20', reason: 'VACATION', note: '' };

describe('absenceErrors (ABS-02)', () => {
  it('lets a complete absence through', () => {
    expect(absenceErrors(draft)).toEqual({});
    expect(absenceErrors({ ...draft, to: draft.from })).toEqual({});
  });

  it('asks for the missing days', () => {
    expect(absenceErrors({ ...draft, from: '', to: '' })).toEqual({
      from: s.fromMissing,
      to: s.toMissing,
    });
  });

  it('finds a last day before the first itself instead of sending it (B12)', () => {
    expect(absenceErrors({ ...draft, from: '2026-12-20', to: '2026-12-14' })).toEqual({
      to: s.toBeforeFrom,
    });
  });

  it('needs a note for «Anderes»', () => {
    expect(absenceErrors({ ...draft, reason: 'OTHER', note: '  ' })).toEqual({
      note: s.noteMissing,
    });
    expect(absenceErrors({ ...draft, reason: 'OTHER', note: 'Militär' })).toEqual({});
  });
});
