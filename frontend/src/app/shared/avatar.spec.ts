import { ChangeDetectionStrategy, Component, Provider, input } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { PersonMascot } from '../api/types';
import { Avatar } from './avatar';
import { Mascots } from './mascots';
import { provideSlot } from './slot';
import { MASCOT } from './slots';

@Component({ selector: 'app-drawing', changeDetection: ChangeDetectionStrategy.OnPush, template: `Okti Level {{ mascot().level }}, {{ size() }}` })
class Drawing {
  readonly mascot = input.required<PersonMascot>();
  readonly size = input.required<number>();
}

describe('The picture beside a name (ERR-81)', () => {
  async function show(...providers: Provider[]): Promise<ComponentFixture<Avatar>> {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), ...providers] });
    TestBed.inject(Mascots).refresh();
    TestBed.inject(HttpTestingController).expectOne('/api/achievements/mascots').flush([{ personId: 'anna', level: 3 }]);
    await Promise.resolve();
    const fixture = TestBed.createComponent(Avatar);
    fixture.componentRef.setInput('person', { id: 'anna', firstName: 'Anna', lastName: 'Muster' });
    fixture.componentRef.setInput('size', 34);
    fixture.detectChanges();
    return fixture;
  }

  it('is her mascot; until its drawing has loaded, her initials keep its place', async () => {
    const fixture = await show(provideSlot(MASCOT, () => Promise.resolve(Drawing)));
    const host: HTMLElement = fixture.nativeElement;
    expect(host.dataset['picture']).toBe('MASCOT');
    const initials = host.querySelector<HTMLElement>('.initials')!;
    expect(initials.textContent).toBe('AM');
    expect([initials.style.width, initials.style.height]).toEqual(['34px', '34px']);

    await vi.waitFor(() => expect(host.textContent!.trim()).toBe('Okti Level 3, 34'));
  });

  it('stays at the initials when the drawing cannot be loaded', async () => {
    const fixture = await show(provideSlot(MASCOT, () => Promise.reject(new Error('offline'))));
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent.trim()).toBe('AM');
  });
});
