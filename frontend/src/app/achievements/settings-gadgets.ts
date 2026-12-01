import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import type { MascotItemEntry } from '../api/types';
import { form } from './catalogue';
import { ITEMS, Spot, SPOTS } from './mascot-items';
import { Gadget } from './shelf';
import { AchievementsStore } from './store';
import { TEXTS } from './texts';

/**
 * Every gadget of the mascot and of the shelf of trophies with what gives it (ERR-53, ERR-61): for coaches and
 * admins, who want to know what there is. Nothing is secret here.
 */
@Component({
  selector: 'app-achievement-gadgets',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Gadget],
  template: `
    @if (store.wardrobe()) {
      <section class="card" aria-labelledby="settings-gadgets" data-testid="settings-gadgets">
        <h2 id="settings-gadgets">{{ t.title(count()) }}</h2>
        <p class="secondary-text">{{ t.hint }}</p>
        <!-- Drawn only once it is opened: many pictures, and most visits are for something else -->
        <details (toggle)="opened($event)">
          <summary data-testid="gadgets-all">{{ t.all }}</summary>
          @if (open()) {
        <div class="choice" role="radiogroup" [attr.aria-label]="t.place">
          @for (s of spots; track s.id) {
            <button
              type="button"
              role="radio"
              class="pick"
              [attr.aria-checked]="spot().id === s.id"
              (click)="spot.set(s)"
              [attr.data-testid]="'gadgets-place-' + s.id"
            >
              {{ names[s.id] ?? s.name }}
            </button>
          }
        </div>
        <ul class="tiles">
          @for (tile of tiles(); track tile.item.id) {
            <li [attr.data-testid]="'gadget-' + tile.item.id">
              <app-achievement-gadget [item]="tile.item" [size]="76" />
              <span class="name">{{ tile.item.name }}</span>
              <span class="note">{{ tile.note }}</span>
            </li>
          }
        </ul>
          }
        </details>
      </section>
    }
  `,
  styles: `
    h2,
    p {
      margin: 0;
    }
    .card {
      display: grid;
      gap: 10px;
    }
    summary {
      cursor: pointer;
      min-height: 40px;
      display: flex;
      align-items: center;
      color: var(--primary);
      font-weight: 600;
    }
    .choice {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 10px;
    }
    .pick {
      all: unset;
      cursor: pointer;
      box-sizing: border-box;
      min-height: 40px;
      display: inline-flex;
      align-items: center;
      padding: 4px 13px;
      border-radius: 999px;
      border: 1.5px solid var(--control-border);
      font: 600 14px/1.2 var(--font);
    }
    .pick[aria-checked='true'] {
      border-color: var(--primary);
      background: var(--primary-soft);
      color: var(--primary);
    }
    .pick:focus-visible {
      outline: 3px solid var(--primary);
      outline-offset: 2px;
    }
    .tiles {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
      gap: 12px 8px;
    }
    .tiles li {
      display: grid;
      justify-items: center;
      align-content: start;
      gap: 3px;
    }
    .name {
      font: 600 13px/1.2 var(--font);
      text-align: center;
      text-wrap: balance;
      hyphens: auto;
    }
    .note {
      font: 400 12px/1.2 var(--font);
      color: var(--muted);
      text-align: center;
      text-wrap: balance;
      hyphens: auto;
      overflow-wrap: anywhere;
    }
  `,
})
export class Gadgets {
  protected readonly store = inject(AchievementsStore);
  protected readonly t = TEXTS.gadgets;
  /** One spot per kind of gadget: what fits a hand or an end of the shelf shows once. */
  protected readonly spots = SPOTS.filter((s) => s.id !== 'right' && s.id !== 'decoRight');
  protected readonly names: Record<string, string> = { left: this.t.hand, decoLeft: this.t.deco };
  protected readonly spot = signal<Spot>(SPOTS.find((s) => s.id === 'hat')!);
  protected readonly open = signal(false);
  protected readonly count = computed(() => this.store.wardrobe()?.items.length ?? 0);

  /** The gadgets of the spot that is picked, with what gives each. */
  protected readonly tiles = computed(() => {
    const slot = this.spot().slot;
    return (this.store.wardrobe()?.items ?? [])
      .filter((entry) => entry.slot === slot && ITEMS[entry.item])
      .map((entry) => ({ item: ITEMS[entry.item], note: this.source(entry) }));
  });

  constructor() {
    // Without achievements there is no wardrobe: the section stays away
    void this.store
      .isEnabled()
      .then((enabled) => (enabled && !this.store.wardrobe() ? this.store.loadWardrobe() : undefined))
      .catch(() => undefined);
  }

  protected opened(event: Event): void {
    this.open.set((event.target as HTMLDetailsElement).open);
  }

  private source(entry: MascotItemEntry): string {
    if (entry.source === 'SHOP') return this.t.shop(entry.price ?? 0);
    if (entry.source === 'LEVEL') return this.t.level(entry.level ?? 0);
    if (entry.source === 'FREE') return this.t.free;
    const a = this.store.catalogue().find((c) => c.id === entry.achievement);
    const name = a ? form(a.name, this.store.gender()) : '';
    return entry.source === 'TITLE' ? this.t.forTitle(name) : this.t.achievement(name);
  }
}
