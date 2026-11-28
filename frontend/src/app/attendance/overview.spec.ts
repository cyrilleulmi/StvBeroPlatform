import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { EventResponse, Overview, PersonSummary } from '../api/types';
import { OverviewSection } from './overview';
import { TEXTS } from '../core/texts';

const NINA: PersonSummary = { id: 'nina', firstName: 'Nina', lastName: 'Roth' } as PersonSummary;
const OVERVIEW = {
  total: { attending: 0, declined: 0, maybe: 0, pending: 0 },
  teams: [],
  coaches: [],
} as unknown as Overview;

/** The dialog «Antwort für … eintragen» of the overview, driven like the template does. */
interface Dialog {
  open(target: { person: PersonSummary; response: EventResponse }): void;
  pick(key: string): void;
  save(event: Event): Promise<void>;
  comment: { (): string; set(v: string): void };
  commentError: () => string | null;
  travelling: { (): boolean; set(v: boolean): void };
}

function setUp(inputs: { travel?: boolean; reasonRequired?: boolean }) {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const fixture = TestBed.createComponent(OverviewSection);
  fixture.componentRef.setInput('eventId', 'e4');
  fixture.componentRef.setInput('data', OVERVIEW);
  fixture.componentRef.setInput('travel', inputs.travel ?? false);
  fixture.componentRef.setInput('reasonRequired', inputs.reasonRequired ?? false);
  fixture.detectChanges();
  const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
  dialog.showModal = () => dialog.setAttribute('open', '');
  dialog.close = () => dialog.removeAttribute('open');
  return {
    fixture,
    page: fixture.componentInstance as unknown as Dialog,
    http: TestBed.inject(HttpTestingController),
  };
}

describe('OverviewSection: response on behalf', () => {
  it('drops the old reason when the answer changes to «dabei»', () => {
    const { page } = setUp({});
    page.open({ person: NINA, response: { status: 'DECLINED', comment: 'Krank' } as EventResponse });
    expect(page.comment()).toBe('Krank');
    page.pick('attending');
    expect(page.comment()).toBe('');
  });

  it('starts «dabei» without its old comment, a typed comment stays', () => {
    const { page } = setUp({});
    page.open({ person: NINA, response: { status: 'ATTENDING', comment: 'alt' } as EventResponse });
    expect(page.comment()).toBe('');
    page.open({ person: NINA, response: { status: 'MAYBE', comment: 'Knie' } as EventResponse });
    page.comment.set('Komme später');
    page.pick('attending');
    expect(page.comment()).toBe('Komme später');
  });

  it('asks for the reason when the variant requires one (VAR-12)', async () => {
    const { page, http } = setUp({ reasonRequired: true });
    page.open({ person: NINA, response: { status: 'PENDING' } as EventResponse });
    page.pick('declined');
    await page.save(new Event('submit'));
    expect(page.commentError()).toBe(TEXTS.response.reasonRequired);
    http.expectNone('/api/events/e4/responses/nina');
  });

  it('sets «reist individuell an» with «dabei» on a match day (ANM-13)', async () => {
    const { page, http } = setUp({ travel: true });
    page.open({ person: NINA, response: { status: 'PENDING' } as EventResponse });
    page.travelling.set(true);
    const saved = page.save(new Event('submit'));
    const req = http.expectOne('/api/events/e4/responses/nina');
    expect(req.request.body).toEqual({ status: 'ATTENDING', comment: null, travelsIndividually: true });
    req.flush({ status: 'ATTENDING', travelsIndividually: true });
    await saved;
  });

  it('sends nothing about travelling for other answers or events', async () => {
    const { page, http } = setUp({ travel: true });
    page.open({ person: NINA, response: { status: 'ATTENDING', travelsIndividually: true } as EventResponse });
    expect(page.travelling()).toBe(true);
    page.pick('declined');
    const saved = page.save(new Event('submit'));
    const req = http.expectOne('/api/events/e4/responses/nina');
    expect(req.request.body).toEqual({ status: 'DECLINED', comment: null });
    req.flush({ status: 'DECLINED' });
    await saved;
  });
});
