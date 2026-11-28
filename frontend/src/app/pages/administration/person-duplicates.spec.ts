import { TEXTS } from '../../core/texts';
import { birthYearError } from './person-duplicates';

describe('birthYearError (PTF-15)', () => {
  it('accepts no year and years from 1900 up to the current one', () => {
    expect(birthYearError('', 2026)).toBeNull();
    expect(birthYearError('1900', 2026)).toBeNull();
    expect(birthYearError('2026', 2026)).toBeNull();
  });

  it('refuses a year in the future, naming the current year', () => {
    expect(birthYearError('2027', 2026)).toBe(TEXTS.people.birthYearFuture(2026));
    expect(birthYearError('2030', 2026)).toBe('Der Jahrgang kann nicht nach 2026 liegen.');
  });

  it('refuses what is not a year', () => {
    expect(birthYearError('1800', 2026)).toBe(TEXTS.people.birthYearInvalid);
    expect(birthYearError('08', 2026)).toBe(TEXTS.people.birthYearInvalid);
    expect(birthYearError('abcd', 2026)).toBe(TEXTS.people.birthYearInvalid);
  });
});
