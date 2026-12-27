import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { MascotItemEntry, MascotSlot } from '@stv/api/types';
import { AuthService } from '@stv/core/auth.service';
import { errorStatus, errorText } from '@stv/core/error-text';
import { LoadError } from '@stv/core/load-error';
import { form } from './catalogue';
import { Mascot } from './mascot';
import { Item, ITEMS } from './mascot-items';
import { LEVELS } from './series';
import { Gadget } from './shelf';
import { AchievementsStore } from './store';
import { TEXTS } from './texts';

/** How something is got; a design worn for a title counts to the achievements. */
type From = 'FREE' | 'LEVEL' | 'ACHIEVEMENT' | 'SHOP';
type Filter = 'ALL' | From;

interface Tile {
  key: string;
  name: string;
  note: string;
  from: From;
  /** A gadget, or … */
  item?: Item;
  /** … the mascot of a level of the series. */
  level?: number;
}

const FILTERS: Filter[] = ['ALL', 'FREE', 'LEVEL', 'ACHIEVEMENT', 'SHOP'];
const KINDS: MascotSlot[] = ['SKIN', 'BACKGROUND', 'HAT', 'GLASSES', 'NECK', 'HAND', 'BLADE', 'GRIP', 'TOPPER', 'FRIEND', 'ANIMATION', 'SHELF'];

/**
 * `/errungenschaften/gadgets` (ERR-68): everything the mascot can look like, on one page. The mascot of every level
 * of the series, then every gadget by where it goes, each with how it is got. For coaches and admins: nothing is
 * secret here.
 */
@Component({
  selector: 'app-achievement-gallery',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, LoadError, Mascot, Gadget],
  template: `
    <header class="head">
      <a class="back" routerLink="/errungenschaften/einstellungen">{{ t.back }}</a>
      <h1>{{ t.title }}</h1>
      <p class="secondary-text">{{ t.intro }}</p>
    </header>

    @if (!auth.canManage()) {
      <p class="message-error" role="alert">{{ t.onlyCoaches }}</p>
    } @else {
      @if (error(); as message) {
        <app-load-error [message]="message" (retry)="load()" />
      }
      @if (off()) {
        <section class="card" data-testid="achievements-off">
          <p>{{ offText }}</p>
        </section>
      } @else if (!store.wardrobe() && !error()) {
        <p class="empty" aria-busy="true">{{ loading }}</p>
      }
      @if (!off() && store.wardrobe()) {
        <div class="choice" role="radiogroup" [attr.aria-label]="t.from">
          @for (f of filters; track f) {
            <button
              type="button"
              role="radio"
              class="pick"
              [attr.aria-checked]="filter() === f"
              (click)="filter.set(f)"
              [attr.data-testid]="'gallery-from-' + f"
            >
              {{ t.fromNames[f] }}
            </button>
          }
        </div>
        <p class="secondary-text" role="status" data-testid="gallery-count">{{ t.shown(count()) }}</p>

        <nav class="choice" [attr.aria-label]="t.jump">
          @for (s of sections(); track s.id) {
            <button type="button" class="jump" (click)="jump(s.id)" [attr.data-testid]="'gallery-jump-' + s.id">
              {{ s.name }}
            </button>
          }
        </nav>

        @for (s of sections(); track s.id) {
          <section class="card" [attr.aria-labelledby]="'gallery-' + s.id" [attr.data-testid]="'gallery-' + s.id">
            <h2 [id]="'gallery-' + s.id" tabindex="-1">
              {{ s.name }}
              <span class="secondary-text">{{ s.tiles.length }}</span>
            </h2>
            @if (s.id === 'ANIMATION') {
              <p class="secondary-text">{{ t.animationHint }}</p>
            }
            <ul class="tiles" [class.wide]="s.id === 'LEVELS'">
              @for (tile of s.tiles; track tile.key) {
                <li [attr.data-testid]="tile.key">
                  @if (tile.item; as item) {
                    <app-achievement-gadget [item]="item" [size]="88" [playable]="item.slot === 'ANIMATION'" />
                  } @else {
                    <app-achievement-mascot [size]="104" [level]="tile.level ?? 0" [decor]="true" [still]="true" />
                  }
                  <span class="name">{{ tile.name }}</span>
                  <span class="note">{{ tile.note }}</span>
                </li>
              }
            </ul>
          </section>
        }
      }
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--section-gap);
    }
    h1,
    h2,
    p {
      margin: 0;
    }
    .head,
    .card {
      display: grid;
      gap: 10px;
    }
    .back {
      justify-self: start;
      color: var(--primary);
      font-weight: 600;
    }
    h2 {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 8px;
      /* A jump leaves some air above the heading */
      scroll-margin-top: 20px;
    }
    h2:focus {
      outline: none;
    }
    .choice {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .pick,
    .jump {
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
    .jump {
      border-color: transparent;
      background: var(--primary-soft);
      color: var(--primary);
    }
    .pick[aria-checked='true'] {
      border-color: var(--primary);
      background: var(--primary-soft);
      color: var(--primary);
    }
    .pick:focus-visible,
    .jump:focus-visible {
      outline: 3px solid var(--primary);
      outline-offset: 2px;
    }
    .tiles {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      /* Three in a row on a phone */
      grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
      gap: 16px 8px;
    }
    .tiles.wide {
      grid-template-columns: repeat(auto-fill, minmax(136px, 1fr));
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
      font: 400 12px/1.25 var(--font);
      color: var(--muted);
      text-align: center;
      text-wrap: balance;
      hyphens: auto;
      overflow-wrap: anywhere;
    }
  `,
})
export class GalleryPage {
  protected readonly store = inject(AchievementsStore);
  protected readonly auth = inject(AuthService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly sources = TEXTS.gadgets;
  protected readonly t = TEXTS.gallery;
  protected readonly loading = TEXTS.loading;
  protected readonly offText = TEXTS.page.off;
  protected readonly filters = FILTERS;

  protected readonly error = signal<string | null>(null);
  /** Achievements are switched off: there is nothing to show (ERR-01). */
  protected readonly off = signal(false);
  protected readonly filter = signal<Filter>('ALL');

  /** The mascots of the levels, then the gadgets by where they go; without what the filter leaves out. */
  protected readonly sections = computed(() => {
    const filter = this.filter();
    const entries = this.store.wardrobe()?.items ?? [];
    const all = [
      { id: 'LEVELS', name: this.t.levels, tiles: this.levels() },
      ...KINDS.map((slot) => ({
        id: slot as string,
        name: this.t.kinds[slot],
        tiles: entries.filter((e) => e.slot === slot && ITEMS[e.item]).map((e) => this.gadget(e)),
      })),
    ];
    return all
      .map((s) => ({ ...s, tiles: s.tiles.filter((tile) => filter === 'ALL' || tile.from === filter) }))
      .filter((s) => s.tiles.length > 0);
  });
  protected readonly count = computed(() => this.sections().reduce((sum, s) => sum + s.tiles.length, 0));

  constructor() {
    if (this.auth.canManage()) void this.load();
  }

  protected async load(): Promise<void> {
    this.error.set(null);
    try {
      await this.store.loadCatalogue();
      await this.store.loadWardrobe();
    } catch (e) {
      if (errorStatus(e) === 404) this.off.set(true);
      else this.error.set(errorText(e));
    }
  }

  /** Scrolls to a section and puts the focus on its heading. */
  protected jump(id: string): void {
    const heading = this.host.nativeElement.querySelector<HTMLElement>(`#gallery-${id}`);
    heading?.scrollIntoView({ block: 'start' });
    heading?.focus({ preventScroll: true });
  }

  private levels(): Tile[] {
    const gender = this.store.gender();
    return LEVELS.map((level, n) => ({
      key: `gallery-level-${n}`,
      name: this.t.level(n),
      note: form(level.title, gender),
      from: 'LEVEL' as const,
      level: n,
    }));
  }

  private gadget(entry: MascotItemEntry): Tile {
    const item = ITEMS[entry.item];
    return {
      key: `gadget-${entry.item}`,
      name: item.name,
      note: this.source(entry),
      from: entry.source === 'TITLE' ? 'ACHIEVEMENT' : entry.source,
      item,
    };
  }

  /** «Serie: Level 9», «Für «Taxi»», «Shop: 40 Punkte». */
  private source(entry: MascotItemEntry): string {
    if (entry.source === 'SHOP') return this.sources.shop(entry.price ?? 0);
    if (entry.source === 'LEVEL') return this.sources.level(entry.level ?? 0);
    if (entry.source === 'FREE') return this.sources.free;
    const a = this.store.catalogue().find((c) => c.id === entry.achievement);
    const name = a ? form(a.name, this.store.gender()) : '';
    if (entry.source === 'TITLE') return this.sources.forTitle(name);
    if (entry.subject) return this.sources.opponent(entry.subject, entry.win ?? 1);
    return entry.star ? this.sources.star(name, entry.star) : this.sources.achievement(name);
  }
}
