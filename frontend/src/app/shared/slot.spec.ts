import { ChangeDetectionStrategy, Component, Provider, input, output, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MISSING_PART, SlotOutlet, provideSlot, slot } from './slot';

const GREETING = slot<{ name: string }, { greeted: string }>('greeting');

@Component({
  selector: 'app-greeting',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button type="button" (click)="greeted.emit(name())">Hoi {{ name() }}</button>`,
})
class Greeting {
  readonly name = input.required<string>();
  readonly greeted = output<string>();
}

@Component({
  selector: 'app-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SlotOutlet],
  template: `
    <h1>Seite</h1>
    <ng-container [appSlot]="slot" [appSlotInputs]="{ name: name() }" [appSlotHandlers]="handlers" [appSlotFallback]="waiting" />
    @if (second()) {
      <ng-container [appSlot]="slot" [appSlotInputs]="{ name: 'Lea' }" />
    }
    <ng-template #waiting><i>lädt</i></ng-template>
  `,
})
class Page {
  readonly slot = GREETING;
  readonly name = signal('Anna');
  readonly second = signal(false);
  readonly heard: string[] = [];
  readonly handlers = { greeted: (name: string) => void this.heard.push(name) };
}

describe('A slot that another frontend fills (E-259)', () => {
  function show(...providers: Provider[]): ComponentFixture<Page> {
    TestBed.configureTestingModule({ providers });
    const fixture = TestBed.createComponent(Page);
    fixture.detectChanges();
    return fixture;
  }
  const text = (fixture: ComponentFixture<Page>) =>
    [...(fixture.nativeElement as HTMLElement).children].map((element) => element.textContent).join(' ');

  /** Until the component has loaded and stands there. */
  const shows = (fixture: ComponentFixture<Page>, expected: string) => vi.waitFor(() => expect(text(fixture)).toBe(expected));

  it('shows the fallback while the component loads, then the component with its inputs and outputs', async () => {
    const fixture = show(provideSlot(GREETING, () => Promise.resolve(Greeting)));
    expect(text(fixture)).toBe('Seite lädt');

    await shows(fixture, 'Seite Hoi Anna');
    // Right in the page, without an element around it
    expect(fixture.nativeElement.querySelector('h1 ~ app-greeting')).not.toBeNull();

    fixture.componentInstance.name.set('Sara');
    await shows(fixture, 'Seite Hoi Sara');

    fixture.nativeElement.querySelector('button').click();
    expect(fixture.componentInstance.heard).toEqual(['Sara']);
  });

  it('loads the component once; a later place shows it at once', async () => {
    const load = vi.fn(() => Promise.resolve(Greeting));
    const fixture = show(provideSlot(GREETING, load));
    await shows(fixture, 'Seite Hoi Anna');
    fixture.componentInstance.second.set(true);
    fixture.detectChanges();
    expect(text(fixture)).toBe('Seite Hoi Anna Hoi Lea');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('leaves the page as it is when nobody fills the slot', async () => {
    const fixture = show();
    await fixture.whenStable();
    expect(text(fixture)).toBe('Seite lädt');
  });

  it('leaves the page usable when loading fails, and the next place tries again', async () => {
    const load = vi.fn<() => Promise<typeof Greeting>>().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(Greeting);
    const fixture = show(provideSlot(GREETING, load));
    await fixture.whenStable();
    expect(text(fixture)).toBe('Seite lädt');

    fixture.componentInstance.second.set(true);
    // The first place gets it as well
    await shows(fixture, 'Seite Hoi Anna Hoi Lea');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('hands a component that cannot be loaded to the reload for a missing part of the app (E-171)', async () => {
    // What the browser says when the file of the old version is gone after a deployment
    const gone = new TypeError('Failed to fetch dynamically imported module: /chunk-OLD.js');
    const missingPart = vi.fn(() => true);
    const fixture = show(
      provideSlot(GREETING, () => Promise.reject(gone)),
      { provide: MISSING_PART, useValue: missingPart },
    );
    await fixture.whenStable();
    expect(missingPart).toHaveBeenCalledExactlyOnceWith(gone);
    expect(text(fixture)).toBe('Seite lädt');
  });
});
