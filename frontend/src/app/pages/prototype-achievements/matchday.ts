import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { PrototypeState } from './demo';
import { Glyph } from './parts';

/** The made-up team mates of the demo person. */
const MATES = ['Lena', 'Noa', 'Sara', 'Mia', 'Jana', 'Elin'];
const TOKENS_EACH = 3;

/**
 * PROTOTYPE (throwaway): what the vote after a match day could look like, and how the MVP shows in the lists of the
 * team. Everyone picks the MVP (one vote, not oneself) and hands out up to three tokens, at most one per team mate.
 * Nothing is sent anywhere.
 */
@Component({
  selector: 'app-proto-matchday',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Glyph],
  template: `
    <section class="card">
      <h2>Nach dem Spieltag <span class="chip">Braucht Neues</span></h2>
      @if (sent()) {
        <p class="thanks" data-testid="proto-vote-sent">
          <app-proto-glyph name="check" [size]="20" /> Danke! Das Team sieht das Resultat, sobald die Abstimmung zu ist.
        </p>
        <button type="button" class="button button-secondary button-small" (click)="again()">Nochmals abstimmen</button>
      } @else {
        <h3>Wer war MVP?</h3>
        <p class="secondary-text">Eine Stimme, nicht für dich selbst.</p>
        <div class="choice" role="radiogroup" aria-label="MVP">
          @for (mate of mates; track mate) {
            <button type="button" role="radio" class="pick" [attr.aria-checked]="mvp() === mate" (click)="mvp.set(mate)">
              {{ mate }}
            </button>
          }
        </div>

        <h3>
          Tokens verteilen
          <span class="secondary-text" data-testid="proto-tokens-left">{{ given().length }} von {{ each }} vergeben</span>
        </h3>
        <p class="secondary-text">Wähle ein Token und dann eine Person. Höchstens eines pro Person, niemand sieht, von wem es kommt.</p>
        <div class="choice" role="radiogroup" aria-label="Token">
          @for (token of tokens(); track token.a.id) {
            <button
              type="button"
              role="radio"
              class="pick token"
              [attr.aria-checked]="token.a.id === picked()"
              [title]="token.a.how"
              (click)="picked.set(token.a.id)"
            >
              <span aria-hidden="true">{{ token.a.emoji }}</span> {{ token.name }}
            </button>
          }
        </div>
        @if (pickedToken(); as token) {
          <p class="secondary-text">«{{ token.name }}»: {{ token.a.how }}</p>
        }
        <ul class="mates">
          @for (mate of mates; track mate) {
            <li>
              <span class="mate">{{ mate }}</span>
              @if (tokenOf(mate); as token) {
                <button type="button" class="given" (click)="take(mate)" [attr.aria-label]="token.name + ' für ' + mate + ' zurücknehmen'">
                  <span aria-hidden="true">{{ token.a.emoji }}</span> {{ token.name }} <span aria-hidden="true">×</span>
                </button>
              } @else {
                <button
                  type="button"
                  class="button button-secondary button-small"
                  [disabled]="!picked() || given().length >= each"
                  [attr.data-testid]="'proto-give-' + mate"
                  (click)="give(mate)"
                >
                  Geben
                </button>
              }
            </li>
          }
        </ul>
        <button type="button" class="button button-primary" [disabled]="!mvp()" (click)="sent.set(true)" data-testid="proto-vote-send">
          Abschicken
        </button>
      }
    </section>

    <section class="card">
      <h2>So zeigt sich der MVP in den Listen</h2>
      <p class="secondary-text">Wer MVP ist, bleibt bis zum nächsten Spieltag bei den Antworten des Teams markiert.</p>
      <ul class="rows">
        <li><span class="avatar">LE</span> <span class="who">Lena</span> <span class="yes">Dabei</span></li>
        <li class="mvp" data-testid="proto-mvp-row">
          <span class="avatar">KI<i aria-hidden="true">★</i></span>
          <span class="who">Kim <span class="chip mvp-chip">MVP</span></span>
          <span class="yes">Dabei</span>
        </li>
        <li><span class="avatar">NO</span> <span class="who">Noa</span> <span class="yes">Dabei</span></li>
      </ul>
    </section>
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--section-gap);
    }
    .card {
      display: grid;
      gap: 10px;
    }
    h2,
    h3,
    p {
      margin: 0;
    }
    h2,
    h3 {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 8px;
    }
    h3 {
      margin-top: 6px;
      font-size: 17px;
    }
    .choice {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .pick {
      all: unset;
      cursor: pointer;
      box-sizing: border-box;
      min-height: 40px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 14px;
      border-radius: 999px;
      border: 1.5px solid var(--control-border);
      font: 600 14px/1.2 var(--font);
    }
    .pick[aria-checked='true'] {
      border-color: var(--primary);
      background: var(--primary-soft);
      color: var(--primary);
    }
    .pick:focus-visible,
    .given:focus-visible {
      outline: 3px solid var(--primary);
      outline-offset: 2px;
    }
    .mates,
    .rows {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
    }
    .mates li,
    .rows li {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 52px;
      border-top: 1.5px solid var(--border);
    }
    .mate,
    .who {
      flex: 1;
      font-weight: 600;
    }
    .given {
      all: unset;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 36px;
      padding: 0 12px;
      border-radius: 999px;
      background: color-mix(in srgb, var(--tag-red) 14%, var(--surface));
      color: var(--tag-red);
      font: 600 14px/1.2 var(--font);
    }
    .thanks {
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--primary);
      font-weight: 600;
    }
    .card > .button {
      justify-self: start;
    }
    .avatar {
      position: relative;
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--primary-soft);
      color: var(--primary);
      font: 700 13px/1 var(--font);
    }
    .yes {
      color: var(--muted);
      font-size: 14px;
    }
    /* The MVP: a ring in the colour of the trophies and a star on the picture */
    .mvp .avatar {
      box-shadow:
        0 0 0 2px var(--surface),
        0 0 0 4.5px var(--mustard);
    }
    .mvp .avatar i {
      position: absolute;
      top: -9px;
      right: -9px;
      display: grid;
      place-items: center;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: var(--mustard);
      color: var(--surface);
      font: 700 12px/1 var(--font);
      font-style: normal;
    }
    .mvp-chip {
      margin-left: 4px;
      background: var(--mustard);
      color: var(--surface);
    }
    @media (prefers-reduced-motion: no-preference) {
      .mvp .avatar i {
        animation: twinkle 2.4s ease-in-out infinite;
      }
      .given {
        animation: pop 320ms cubic-bezier(0.2, 1.6, 0.4, 1);
      }
    }
    @keyframes twinkle {
      50% {
        transform: scale(1.22) rotate(20deg);
      }
    }
    @keyframes pop {
      from {
        transform: scale(0.6);
        opacity: 0;
      }
    }
  `,
})
export class Matchday {
  private readonly state = inject(PrototypeState);
  protected readonly mates = MATES;
  protected readonly each = TOKENS_EACH;

  protected readonly mvp = signal<string | null>(null);
  protected readonly picked = signal<string | null>(null);
  /** Who got which token from Kim. */
  protected readonly given = signal<{ mate: string; token: string }[]>([]);
  protected readonly sent = signal(false);

  protected readonly tokens = computed(() => this.state.visible().filter((s) => s.a.category === 'tokens'));
  protected readonly pickedToken = computed(() => this.tokens().find((t) => t.a.id === this.picked()) ?? null);

  protected tokenOf(mate: string) {
    const token = this.given().find((g) => g.mate === mate)?.token;
    return this.tokens().find((t) => t.a.id === token) ?? null;
  }

  protected give(mate: string): void {
    const token = this.picked();
    if (token && this.given().length < TOKENS_EACH) this.given.update((g) => [...g, { mate, token }]);
  }

  protected take(mate: string): void {
    this.given.update((g) => g.filter((x) => x.mate !== mate));
  }

  protected again(): void {
    this.sent.set(false);
    this.mvp.set(null);
    this.given.set([]);
  }
}
