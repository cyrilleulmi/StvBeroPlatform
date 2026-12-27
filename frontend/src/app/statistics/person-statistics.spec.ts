import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { PersonStatistics } from '../api/types';
import { PersonStatisticsPage } from './person-statistics';

const answer = (joinedOn: string) =>
  ({
    person: { id: 'kim', firstName: 'Kim', lastName: 'Vogel' },
    season: { name: '2026/27', startDate: '2026-07-01', endDate: '2027-06-30' },
    from: '2026-07-01',
    to: '2026-11-16',
    teams: [],
    events: [],
    statistics: { joinedOn, attendanceEvents: 1 },
  }) as unknown as PersonStatistics;

async function baseText(joinedOn: string): Promise<string> {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
  });
  const fixture = TestBed.createComponent(PersonStatisticsPage);
  fixture.componentRef.setInput('personId', 'kim');
  fixture.detectChanges();
  TestBed.inject(HttpTestingController).expectOne('/api/statistics/persons/kim').flush(answer(joinedOn));
  await fixture.whenStable();
  fixture.detectChanges();
  const base = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="statistics-base"]');
  return base?.textContent ?? '';
}

describe('PersonStatisticsPage (STA-07)', () => {
  it('says since when a player who joined during the season is in the team', async () => {
    expect(await baseText('2026-10-01')).toContain('Im Team seit 01.10.2026.');
  });

  it('says nothing about it for a player who was there from the start of the season', async () => {
    expect(await baseText('2026-07-01')).not.toContain('Im Team seit');
  });
});
