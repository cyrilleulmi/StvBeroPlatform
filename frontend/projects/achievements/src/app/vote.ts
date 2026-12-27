import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { MatchDayVote as Vote, Token, VoteInput } from '@stv/api/types';
import { errorText } from '@stv/core/error-text';
import { dateTime, name } from '@stv/core/format';
import { board, Shown } from './model';
import { Glyph } from './parts';
import { AchievementsStore } from './store';
import { TEXTS } from './texts';

const TOKENS_EACH = 3;

/**
 * The vote after a match day (ERR-40 to ERR-45), on the page of the match day: everybody who was there picks the
 * MVP (one vote, not herself) and hands out up to three tokens, at most one per team mate. It shows nothing before
 * the match day is over, for other events, and while the club has achievements switched off.
 */
@Component({
  selector: 'app-match-day-vote',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Glyph],
  template: `
    @if (vote(); as v) {
      @if (v.state !== 'NOT_YET') {
        <section class="card" aria-labelledby="vote-title" data-testid="match-day-vote" [attr.data-state]="v.state">
          <h2 id="vote-title">{{ t.title }}</h2>
          @if (error(); as message) {
            <p class="message-error" role="alert">{{ message }}</p>
          }
          @if (v.state === 'CLOSED') {
            <p class="thanks" data-testid="vote-result">
              <app-achievement-glyph name="star" [size]="20" />
              {{ v.mvps?.length ? t.closedMvp(names(v)) : t.closedNone }}
            </p>
            <p class="secondary-text">{{ t.closedTokens }}</p>
          } @else if (!v.mayVote) {
            <p class="secondary-text">{{ t.notThere }}</p>
            <p class="secondary-text">{{ t.open(until(v), v.voters) }}</p>
          } @else if (v.mine && !editing()) {
            <p class="thanks" data-testid="vote-sent">
              <app-achievement-glyph name="check" [size]="20" /> {{ t.thanks(until(v)) }}
            </p>
            <button type="button" class="button button-secondary button-small" (click)="edit(v)" data-testid="vote-change">
              {{ t.change }}
            </button>
          } @else {
            <h3 id="vote-mvp">{{ t.mvp }}</h3>
            <p class="secondary-text">{{ t.mvpHint }}</p>
            <div class="choice" role="radiogroup" aria-labelledby="vote-mvp">
              @for (mate of v.candidates; track mate.id) {
                <button
                  type="button"
                  role="radio"
                  class="pick"
                  [attr.aria-checked]="mvp() === mate.id"
                  (click)="mvp.set(mate.id)"
                  [attr.data-testid]="'vote-mvp-' + mate.id"
                >
                  {{ name(mate) }}
                </button>
              }
              <button type="button" role="radio" class="pick" [attr.aria-checked]="mvp() === null" (click)="mvp.set(null)">
                {{ t.nobody }}
              </button>
            </div>

            @if (tokens().length > 0) {
              <h3 id="vote-tokens">
                {{ t.tokens }}
                <span class="secondary-text" data-testid="vote-tokens-given">{{ t.given(given().length, each) }}</span>
              </h3>
              <p class="secondary-text">{{ t.tokensHint }}</p>
              <div class="choice" role="radiogroup" [attr.aria-label]="t.token">
                @for (token of tokens(); track token.a.id) {
                  <button
                    type="button"
                    role="radio"
                    class="pick token"
                    [attr.aria-checked]="token.a.id === picked()"
                    (click)="picked.set(token.a.id)"
                    [attr.data-testid]="'vote-token-' + token.a.id"
                  >
                    <span aria-hidden="true">{{ token.emoji }}</span> {{ token.name }}
                  </button>
                }
              </div>
              @if (pickedToken(); as token) {
                <p class="secondary-text">«{{ token.name }}»: {{ token.a.how }}</p>
              }
              <ul class="mates">
                @for (mate of v.candidates; track mate.id) {
                  <li>
                    <span class="mate">{{ name(mate) }}</span>
                    @if (tokenOf(mate.id); as token) {
                      <button type="button" class="given" (click)="take(mate.id)" [attr.aria-label]="t.takeBack(token.name, name(mate))">
                        <span aria-hidden="true">{{ token.emoji }}</span> {{ token.name }} <span aria-hidden="true">×</span>
                      </button>
                    } @else {
                      <button
                        type="button"
                        class="button button-secondary button-small"
                        [disabled]="!picked() || given().length >= each"
                        [attr.data-testid]="'vote-give-' + mate.id"
                        (click)="give(mate.id)"
                      >
                        {{ t.give }}
                      </button>
                    }
                  </li>
                }
              </ul>
            }
            <button type="button" class="button button-primary" [disabled]="sending()" (click)="send()" data-testid="vote-send">
              {{ t.send }}
            </button>
          }
        </section>
      }
    }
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
export class MatchDayVote {
  private readonly http = inject(HttpClient);
  private readonly store = inject(AchievementsStore);
  protected readonly t = TEXTS.vote;
  protected readonly name = name;
  protected readonly each = TOKENS_EACH;

  readonly eventId = input.required<string>();
  /** The teams of the match day: the first one the person plays in decides how the tokens are called. */
  readonly teams = input<readonly { id: string }[]>([]);

  protected readonly vote = signal<Vote | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly editing = signal(false);
  protected readonly sending = signal(false);
  protected readonly mvp = signal<string | null>(null);
  protected readonly picked = signal<string | null>(null);
  /** Who gets which token. */
  protected readonly given = signal<{ personId: string; token: string }[]>([]);

  /** The tokens the team has switched on, with its names. */
  protected readonly tokens = computed<Shown[]>(() => {
    const team = this.store.mine()?.teams.find((t) => this.teams().some((own) => own.id === t.team.id));
    if (!team) return [];
    return board(this.store.catalogue(), 'TEAM', team.settings, [], this.store.gender()).filter(
      (s) => s.a.category === 'tokens',
    );
  });
  protected readonly pickedToken = computed(() => this.tokens().find((t) => t.a.id === this.picked()) ?? null);

  constructor() {
    effect(() => {
      const eventId = this.eventId();
      untracked(() => void this.load(eventId));
    });
  }

  private async load(eventId: string): Promise<void> {
    try {
      if (!(await this.store.isEnabled())) return;
      this.vote.set(await firstValueFrom(this.http.get<Vote>(`/api/events/${eventId}/vote`)));
      if (!this.store.mine()) await this.store.load();
    } catch {
      // No vote for this event, or achievements are switched off: the section does not show
      this.vote.set(null);
    }
  }

  protected names(vote: Vote): string {
    return (vote.mvps ?? []).map(name).join(', ');
  }

  protected until(vote: Vote): string {
    return dateTime(vote.closesAt);
  }

  protected tokenOf(personId: string): Shown | null {
    const token = this.given().find((g) => g.personId === personId)?.token;
    return this.tokens().find((t) => t.a.id === token) ?? null;
  }

  protected give(personId: string): void {
    const token = this.picked();
    if (token && this.given().length < TOKENS_EACH) this.given.update((g) => [...g, { personId, token }]);
  }

  protected take(personId: string): void {
    this.given.update((g) => g.filter((x) => x.personId !== personId));
  }

  /** Change the vote: start from what was sent. */
  protected edit(vote: Vote): void {
    this.mvp.set(vote.mine?.mvp ?? null);
    this.given.set((vote.mine?.tokens ?? []).map((g) => ({ personId: g.personId, token: `TOKEN_${g.token}` })));
    this.editing.set(true);
  }

  protected async send(): Promise<void> {
    const input: VoteInput = {
      mvp: this.mvp() ?? undefined,
      tokens: this.given().map((g) => ({ personId: g.personId, token: g.token.replace('TOKEN_', '') as Token })),
    };
    this.sending.set(true);
    this.error.set(null);
    try {
      this.vote.set(await firstValueFrom(this.http.put<Vote>(`/api/events/${this.eventId()}/vote`, input)));
      this.editing.set(false);
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.sending.set(false);
    }
  }
}
