import { START_PAGE_DAYS, startPageChoices, startPageDays } from './event-form-model';

describe('«Auf der Startseite anzeigen» (TER-38)', () => {
  it('sends the days only for an event of the type OTHER, nothing for «Immer»', () => {
    expect(startPageDays({ type: 'OTHER', startPage: '14' })).toBe(14);
    expect(startPageDays({ type: 'OTHER', startPage: '' })).toBeNull();
    expect(startPageDays({ type: 'PRACTICE', startPage: '14' })).toBeNull();
    expect(startPageDays({ type: 'MATCH_DAY', startPage: '14' })).toBeNull();
  });

  it('offers eight, four, two weeks and one week, and a value of the event that is none of them', () => {
    expect(startPageChoices('')).toEqual([...START_PAGE_DAYS]);
    expect(startPageChoices('14')).toEqual([56, 28, 14, 7]);
    expect(startPageChoices('30')).toEqual([56, 30, 28, 14, 7]);
  });
});
