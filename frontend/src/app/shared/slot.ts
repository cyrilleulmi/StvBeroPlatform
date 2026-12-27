import {
  Directive,
  Injectable,
  InjectionToken,
  InputSignal,
  OutputRef,
  Provider,
  Signal,
  TemplateRef,
  Type,
  ViewContainerRef,
  WritableSignal,
  computed,
  effect,
  inject,
  input,
  inputBinding,
  outputBinding,
  signal,
  untracked,
} from '@angular/core';
import { reloadForMissingPart } from '../core/navigation-error';

/**
 * A place in a page that another frontend fills (docs/architecture.md, «Micro frontends»). The page knows only the
 * name of the slot, what goes in and what comes out (`slots.ts`); which component stands there is said where the
 * frontends are put together (`frontends/`), and it is loaded when the place first shows.
 */
export interface Slot<I extends object, O extends object = object> {
  readonly name: string;
  /** Only for the compiler: a slot has no such value. */
  readonly types?: { inputs: I; outputs: O };
}

export function slot<I extends object, O extends object = object>(name: string): Slot<I, O> {
  return { name };
}

/**
 * A component that takes and tells at least what the slot says. An input it requires beyond the slot is not seen
 * by the build: who adds one adds it to the slot (`slots.ts`) as well.
 */
export type SlotComponent<I extends object, O extends object> = { [K in keyof I]: InputSignal<I[K]> } & {
  [K in keyof O]: OutputRef<O[K]>;
};

/** What the page does with what the component tells. */
export type SlotHandlers<O extends object> = { [K in keyof O]?: (value: O[K]) => void };

interface SlotEntry {
  name: string;
  load: () => Promise<Type<unknown>>;
}

const SLOT_ENTRIES = new InjectionToken<SlotEntry[]>('slots');

/** What happens when the component of a slot cannot be loaded: after a new version the page is loaded afresh. */
export const MISSING_PART = new InjectionToken<(error: unknown) => unknown>('missing part', {
  providedIn: 'root',
  factory: () => reloadForMissingPart,
});

/** Fills a slot. The build fails if the component does not fit the slot. */
export function provideSlot<I extends object, O extends object>(
  place: Slot<I, O>,
  load: () => Promise<Type<SlotComponent<I, O>>>,
): Provider {
  return { provide: SLOT_ENTRIES, multi: true, useValue: { name: place.name, load } satisfies SlotEntry };
}

/** The components of the slots: each is loaded once, when its slot is asked for the first time. */
@Injectable({ providedIn: 'root' })
export class Slots {
  private readonly entries = new Map((inject(SLOT_ENTRIES, { optional: true }) ?? []).map((e) => [e.name, e]));
  private readonly components = new Map<string, WritableSignal<Type<unknown> | null>>();
  private readonly settled = new Set<string>();
  private readonly missingPart = inject(MISSING_PART);

  /**
   * `null` while it loads, when nobody fills the slot, and when loading failed: then the next place tries again.
   * A component that is gone because a new version was deployed loads the page afresh (E-171), so a page never
   * stays without its parts for good; one that could not be fetched for another reason leaves the page as it is.
   */
  component(name: string): Signal<Type<unknown> | null> {
    let found = this.components.get(name);
    if (!found) this.components.set(name, (found = signal(null)));
    const entry = this.entries.get(name);
    if (entry && !this.settled.has(name)) {
      this.settled.add(name);
      const target = found;
      entry.load().then(
        (type) => target.set(type),
        (error: unknown) => {
          this.settled.delete(name);
          void this.missingPart(error);
        },
      );
    }
    return found;
  }
}

/**
 * Shows the component of a slot: `<ng-container [appSlot]="VOTE" [appSlotInputs]="{ eventId: id }" />`. The component
 * stands right there, without an element around it. Until it has loaded, and if it cannot be loaded, the fallback
 * shows, or nothing: the page works without it.
 */
@Directive({ selector: '[appSlot]' })
export class SlotOutlet<I extends object, O extends object = object> {
  readonly slot = input.required<Slot<I, O>>({ alias: 'appSlot' });
  readonly inputs = input.required<I>({ alias: 'appSlotInputs' });
  readonly handlers = input<SlotHandlers<O>>({}, { alias: 'appSlotHandlers' });
  readonly fallback = input<TemplateRef<unknown> | null>(null, { alias: 'appSlotFallback' });

  constructor() {
    const container = inject(ViewContainerRef);
    const slots = inject(Slots);
    const name = computed(() => this.slot().name);
    effect(() => {
      const type = slots.component(name())();
      const fallback = this.fallback();
      untracked(() => {
        container.clear();
        if (type) {
          container.createComponent(type, { bindings: this.bindings() });
        } else if (fallback) {
          container.createEmbeddedView(fallback);
        }
      });
    });
  }

  private bindings() {
    const inputs = Object.keys(this.inputs()) as (keyof I & string)[];
    const handlers = Object.keys(this.handlers()) as (keyof O & string)[];
    return [
      ...inputs.map((key) => inputBinding(key, () => this.inputs()[key])),
      ...handlers.map((key) => outputBinding<O[typeof key]>(key, (value) => this.handlers()[key]?.(value))),
    ];
  }
}
