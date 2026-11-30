import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { CELEBRATIONS, PrototypeState, Shown } from './demo';
import { Detail } from './detail';
import { Glyph, Mascot } from './parts';
import { VariantA } from './variant-a';
import { VariantB } from './variant-b';
import { VariantC } from './variant-c';
import { VariantD } from './variant-d';

/**
 * PROTOTYPE (throwaway): four design variants of the achievements of a player, on `/prototyp/errungenschaften`,
 * switchable with `?variant=A…D`, the bar at the bottom or the arrow keys. Only in test mode. Nothing is stored
 * in the backend; the demo person is made up. Question: what should gamification look like?
 */
const VARIANTS = [
  {
    key: 'A',
    name: 'Vitrine',
    about: 'Der Pokalschrank des Vereins: glänzende Medaillen am Band, nach Themen auf Regalen. Laut und feierlich.',
  },
  {
    key: 'B',
    name: 'Stickerheft',
    about: 'Ein Sammelalbum: leere Felder warten auf ihren Sticker, die Serie ist eine Stempelkarte. Verspielt.',
  },
  {
    key: 'C',
    name: 'Hallenwimpel',
    about: 'In der Sprache der App: Wimpel an der Leine wie unter dem Hallendach, die Serie auf der Anzeigetafel. Ruhig.',
  },
  {
    key: 'D',
    name: 'Saisonweg',
    about: 'Ein Weg von Rang zu Rang mit Löchli als Begleiter. Im Zentrum steht, was man diese Woche holen kann.',
  },
];

@Component({
  selector: 'app-achievements-prototype',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Glyph, Mascot, Detail, VariantA, VariantB, VariantC, VariantD],
  host: { '(document:keydown)': 'onKey($event)' },
  template: `
    <header class="intro card">
      <app-proto-mascot [size]="76" [mood]="celebration() ? 'wow' : 'happy'" (poked)="poke()" />
      <div class="intro-text">
        <p><span class="chip">Prototyp</span></p>
        <h1>Errungenschaften</h1>
        <p class="secondary-text">
          Vier Entwürfe mit denselben Medaillen. Antippen zeigt, wie man eine holt. Kim und alle Zahlen sind erfunden.
        </p>
      </div>
      <div class="actions">
        <button type="button" class="button button-primary" (click)="celebrate()" data-testid="proto-celebrate">
          Feiern ausprobieren
        </button>
        <a class="button button-secondary" routerLink="katalog">Alle Ränge und Medaillen</a>
        <button type="button" class="button button-secondary" (click)="reset()">Zurücksetzen</button>
      </div>
    </header>

    <p class="about">
      <strong>{{ current().key }} · {{ current().name }}.</strong> {{ current().about }}
    </p>

    @switch (current().key) {
      @case ('B') {
        <app-proto-variant-b [celebration]="celebration()" (pick)="picked.set($event)" (celebrated)="celebration.set(null)" />
      }
      @case ('C') {
        <app-proto-variant-c [celebration]="celebration()" (pick)="picked.set($event)" (celebrated)="celebration.set(null)" />
      }
      @case ('D') {
        <app-proto-variant-d [celebration]="celebration()" (pick)="picked.set($event)" (celebrated)="celebration.set(null)" />
      }
      @default {
        <app-proto-variant-a [celebration]="celebration()" (pick)="picked.set($event)" (celebrated)="celebration.set(null)" />
      }
    }

    @if (picked(); as shown) {
      <app-proto-detail [shown]="shown" (closed)="picked.set(null)" />
    }

    <nav class="switcher" aria-label="Entwurf wechseln">
      <button type="button" (click)="step(-1)" aria-label="Vorheriger Entwurf">
        <app-proto-glyph name="chevron-left" [size]="22" />
      </button>
      <span class="label" data-testid="proto-variant">{{ current().key }} · {{ current().name }}</span>
      <button type="button" (click)="step(1)" aria-label="Nächster Entwurf">
        <app-proto-glyph name="chevron-right" [size]="22" />
      </button>
    </nav>
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--section-gap);
      padding-bottom: 72px;
    }
    h1,
    p {
      margin: 0;
    }
    .intro {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 12px 14px;
      align-items: center;
    }
    .intro-text {
      display: grid;
      gap: 4px;
    }
    .actions {
      grid-column: 1 / -1;
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .about {
      padding: 0 2px;
    }
    .switcher {
      position: fixed;
      left: 50%;
      bottom: calc(72px + env(safe-area-inset-bottom));
      transform: translateX(-50%);
      z-index: 50;
      display: flex;
      align-items: center;
      gap: 4px;
      padding: 4px;
      border-radius: 999px;
      background: #111827;
      color: #fff;
      box-shadow: 0 6px 20px rgb(0 0 0 / 0.35);
      white-space: nowrap;
    }
    .switcher button {
      all: unset;
      cursor: pointer;
      width: 44px;
      height: 44px;
      display: grid;
      place-items: center;
      border-radius: 50%;
    }
    .switcher button:focus-visible {
      outline: 3px solid #93c5fd;
    }
    .label {
      min-width: 150px;
      text-align: center;
      font: 700 16px/1 var(--font-display);
    }
    @media (min-width: 1024px) {
      .switcher {
        bottom: 18px;
      }
    }
  `,
})
export class AchievementsPrototype {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly state = inject(PrototypeState);

  private readonly key = toSignal(this.route.queryParamMap.pipe(map((params) => params.get('variant'))));
  protected readonly current = computed(() => VARIANTS.find((v) => v.key === this.key()?.toUpperCase()) ?? VARIANTS[0]);
  protected readonly picked = signal<Shown | null>(null);
  protected readonly celebration = signal<Shown | null>(null);
  private turn = 0;
  private pokes = 0;

  protected step(by: number): void {
    const at = VARIANTS.indexOf(this.current());
    const next = VARIANTS[(at + by + VARIANTS.length) % VARIANTS.length];
    this.celebration.set(null);
    void this.router.navigate([], { queryParams: { variant: next.key }, replaceUrl: true });
  }

  protected onKey(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [contenteditable]')) return;
    if (event.key === 'ArrowLeft') this.step(-1);
    if (event.key === 'ArrowRight') this.step(1);
    if (event.key === 'Escape') {
      this.picked.set(null);
      this.celebration.set(null);
    }
  }

  protected celebrate(): void {
    this.picked.set(null);
    this.celebration.set(this.state.earn(CELEBRATIONS[this.turn++ % CELEBRATIONS.length]));
  }

  protected reset(): void {
    this.state.resetPlay();
    this.celebration.set(null);
    this.turn = 0;
    this.pokes = 0;
  }

  /** The easter egg: seven taps on the mascot. */
  protected poke(): void {
    if (++this.pokes === 7) this.celebration.set(this.state.earn('mascot'));
  }
}
