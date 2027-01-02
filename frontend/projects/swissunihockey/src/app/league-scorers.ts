import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { LeagueScorers } from '@stv/api/types';
import { AuthService } from '@stv/core/auth.service';
import { errorStatus, errorText } from '@stv/core/error-text';
import { TEXTS } from '@stv/core/texts';
import { dateTime } from './date-time';
import { ScorerTable } from './scorer-table';

/** So many of the group show at first; the rest with a button. */
const FIRST = 20;

/** After a reload that failed the open page tries again after this long. */
const RETRY_SECONDS = 120;

/**
 * The scorers of the group of a team (`/teams/:teamId/liga/skorer`, SUH-18): the own team with its ranks in the
 * group, then the whole group. On a match day it brings itself up to date while it is open (SUH-19).
 */
@Component({
  selector: 'app-league-scorers',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ScorerTable],
  template: `
    <div class="header">
      <a class="back" [routerLink]="['/swissunihockey']" [queryParams]="{ team: teamId() }">{{ back }}</a>
      <h1>{{ t.title }}</h1>
      @if (data(); as d) {
        <p class="secondary-text">{{ texts.league.leagueGroup(d.league ?? null, d.group ?? null) || d.teamName }}</p>
      }
    </div>
    @if (error(); as message) {
      <p class="message-error" role="alert">{{ message }}</p>
    }
    <div class="sections" [attr.aria-busy]="loading() ? 'true' : null">
      @if (loading()) {
        <p class="empty">{{ t.loading }}</p>
      } @else if (data(); as d) {
        @if (!d.linked) {
          <p class="empty" data-testid="scorers-not-linked">{{ texts.league.notLinked }}</p>
        } @else {
          @if (d.loading) {
            <p class="message-notice" role="status" data-testid="scorers-loading">{{ t.stillLoading }}</p>
          } @else if (!d.complete) {
            <p class="message-notice" data-testid="scorers-incomplete">{{ t.incomplete }}</p>
          }
          @if (d.loadedAt) {
            <p class="secondary-text" data-testid="scorers-loaded-at">
              {{ texts.league.loadedAt(dateTime(d.loadedAt)) }}
              @if (!d.loading && d.reloadAfterSeconds) {
                {{ t.matchDay }}
              }
            </p>
          }
          @if (d.scorers.length === 0) {
            <p class="empty" data-testid="scorers-none">{{ t.none }}</p>
          } @else {
            <section class="card" aria-labelledby="scorers-own-title" data-testid="scorers-own">
              <h2 id="scorers-own-title" class="section-title">{{ t.own }}</h2>
              @if (own().length === 0) {
                <p class="empty">{{ t.noneOwn }}</p>
              } @else {
                <p class="secondary-text">{{ t.ownHint }}</p>
                <app-scorer-table [label]="t.own" [scorers]="own()" />
              }
            </section>
            <section class="card" aria-labelledby="scorers-group-title" data-testid="scorers-group">
              <h2 id="scorers-group-title" class="section-title">{{ t.group }}</h2>
              <app-scorer-table [label]="t.group" [scorers]="shown()" [markOwn]="true" />
              @if (shown().length < d.scorers.length) {
                <button
                  type="button"
                  class="button button-secondary button-small"
                  data-testid="scorers-all"
                  (click)="all.set(true)"
                >
                  {{ t.showAll(d.scorers.length) }}
                </button>
              }
              <p class="secondary-text" data-testid="scorers-source">
                {{ t.source(d.withReport, d.matches, d.goalsNamed, d.goals) }} {{ t.order }}
              </p>
            </section>
          }
        }
      }
    </div>
  `,
  styles: `
    :host,
    .sections {
      display: grid;
      gap: var(--section-gap);
      min-width: 0;
    }
    .card {
      min-width: 0;
    }
    .card > p {
      margin: 8px 0;
    }
    .sections > p {
      margin: 0;
    }
    .button {
      margin-top: 12px;
    }
  `,
})
export class LeagueScorersPage {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  protected readonly texts = TEXTS;
  protected readonly t = TEXTS.scorers;
  protected readonly back = TEXTS.analysis.back;

  /** Route `/teams/:teamId/liga/skorer` */
  readonly teamId = input.required<string>();

  protected readonly data = signal<LeagueScorers | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly all = signal(false);

  protected readonly own = computed(() => this.data()?.scorers.filter((s) => s.own) ?? []);
  protected readonly shown = computed(() => {
    const scorers = this.data()?.scorers ?? [];
    return this.all() ? scorers : scorers.slice(0, FIRST);
  });

  protected readonly dateTime = dateTime;

  /** When the open page asks again (SUH-19), in milliseconds since 1970; `null`: not at all. */
  private reloadAt: number | null = null;
  private closed = false;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => {
      const teamId = this.teamId();
      untracked(() => void this.load(teamId));
    });
    // A hidden page asks nothing; when it is visible again, it catches up
    const onVisible = () => this.reloadWhenDue();
    document.addEventListener('visibilitychange', onVisible);
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('visibilitychange', onVisible);
      this.closed = true;
      this.again(null);
    });
  }

  private again(seconds: number | null): void {
    clearTimeout(this.timer);
    this.reloadAt = seconds === null ? null : Date.now() + seconds * 1000;
    if (seconds !== null) this.timer = setTimeout(() => this.reloadWhenDue(), seconds * 1000);
  }

  private reloadWhenDue(): void {
    if (this.reloadAt === null || Date.now() < this.reloadAt || document.visibilityState !== 'visible') return;
    void this.reload(this.teamId());
  }

  /** Brings the list up to date without taking away what is shown; a failure keeps it and tries again. */
  private async reload(teamId: string): Promise<void> {
    this.again(null);
    try {
      const data = await this.fetch(teamId);
      if (teamId === this.teamId()) this.show(data);
    } catch {
      if (teamId === this.teamId()) this.again(RETRY_SECONDS);
    }
  }

  private fetch(teamId: string): Promise<LeagueScorers> {
    return firstValueFrom(this.http.get<LeagueScorers>(`/api/teams/${teamId}/league/scorers`));
  }

  private show(data: LeagueScorers): void {
    this.data.set(data);
    if (!this.closed) this.again(data.reloadAfterSeconds ?? null);
  }

  private async load(teamId: string): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    this.data.set(null);
    this.all.set(false);
    this.again(null);
    const me = this.auth.me();
    if (me && !this.auth.canManage() && !me.memberships.some((m) => m.team.id === teamId)) {
      // Without membership do not even ask; the backend refuses (403), as on the league page.
      this.error.set(TEXTS.common.noPermission);
      this.loading.set(false);
      return;
    }
    try {
      const data = await this.fetch(teamId);
      if (teamId === this.teamId()) this.show(data);
    } catch (e) {
      if (teamId === this.teamId()) this.error.set(errorStatus(e) === 404 ? TEXTS.teams.notFound : errorText(e));
    } finally {
      if (teamId === this.teamId()) this.loading.set(false);
    }
  }
}
