import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { ComparisonMatch, League, TeamComparison } from '../api/types';
import { errorStatus, errorText } from '../core/error-text';
import { TEXTS } from '../core/texts';
import { clockTime, parts, weekday } from '../core/time';
import {
  balanceRows,
  commonRows,
  courseRows,
  goalRows,
  pairing,
  playedText,
  standingRows,
} from './comparison-rows';
import { ComparisonTable } from './comparison-table';
import { suTeamUrl } from './su-team-url';

const two = (n: number) => String(n).padStart(2, '0');

/** «Sa 07.11.2026» */
function day(iso: string): string {
  const p = parts(iso);
  return `${weekday(p)} ${two(p.day)}.${two(p.month)}.${p.year}`;
}

/**
 * «Teamvergleich» (`/teams/:teamId/vergleich/:suTeamId`, SUH-17): the own team and one opponent of its league table
 * side by side, for preparing a match. Opened from the table and the matches of the league overview and from the
 * matches of a match day. Everything comes from swiss unihockey; the first view of an opponent loads its matches
 * and match reports and takes a moment. «Gegner» switches to another team of the table.
 */
@Component({
  selector: 'app-team-comparison',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ComparisonTable],
  template: `
    <div class="header">
      <a class="back" [routerLink]="['/swissunihockey']" [queryParams]="{ team: teamId() }">{{ t.back }}</a>
      <h1>{{ t.title }}</h1>
      <p class="secondary-text">{{ t.intro }}</p>
    </div>

    @if (opponents().length > 1) {
      <div class="field opponent-switch">
        <label for="comparison-opponent">{{ t.opponent }}</label>
        <select
          id="comparison-opponent"
          name="comparison-opponent"
          data-testid="comparison-opponent"
          (change)="switchOpponent($any($event.target).value)"
        >
          @for (o of opponents(); track o.suTeamId) {
            <option [value]="o.suTeamId" [selected]="o.suTeamId === opponentId()">
              {{ t.rank(o.rank) }} {{ o.team }}
            </option>
          }
        </select>
      </div>
    }

    @if (error(); as message) {
      <p class="message-error" role="alert">{{ message }}</p>
    }

    <div class="sections" [attr.aria-busy]="loading() ? 'true' : null" data-testid="comparison">
      @if (loading()) {
        <p class="empty">{{ t.loading }}</p>
      } @else if (data(); as d) {
        @let own = d.own;
        @let opp = d.opponent;
        @if (!d.complete) {
          <p class="message-notice" role="status" data-testid="comparison-incomplete">{{ t.incomplete }}</p>
        }

        <!-- The two teams, like the head of a scoreboard -->
        <section class="card board versus" aria-labelledby="comparison-versus-title" data-testid="comparison-versus">
          <h2 id="comparison-versus-title" class="visually-hidden">{{ t.pairing(own.name, opp.name) }}</h2>
          <div class="versus-teams">
            @for (side of [own, opp]; track side.suTeamId; let first = $first) {
              <p
                class="versus-team"
                [attr.data-side]="first ? 'own' : 'opponent'"
                [attr.data-testid]="'comparison-versus-' + (first ? 'own' : 'opponent')"
              >
                <span class="versus-rank">{{ side.standing ? t.rank(side.standing.rank) : t.none }}</span>
                <span class="versus-word">{{ texts.league.column.rank }}</span>
                <span class="versus-name">{{ side.name }}</span>
              </p>
            }
          </div>
          <p class="secondary-text">
            {{ texts.league.leagueGroup(d.league ?? null, d.group ?? null) }}
            @if (d.loadedAt) {
              · {{ texts.league.loadedAt(day(d.loadedAt) + ', ' + time(d.loadedAt)) }}
            }
          </p>
        </section>

        @if (d.nextMeeting; as next) {
          <section class="card" aria-labelledby="comparison-next-title" data-testid="comparison-next">
            <h2 id="comparison-next-title" class="section-title">{{ t.nextMeeting }}</h2>
            <p class="next-when">{{ day(next.startTime) }} · {{ time(next.startTime) }}</p>
            <p>{{ next.home ? t.home(next.opponent) : t.away(next.opponent) }}</p>
            <p class="secondary-text">{{ texts.league.venue(next.hall, next.location ?? null) }}</p>
            @if (next.eventId) {
              <a class="to-match-day" [routerLink]="['/termine', next.eventId]">{{ texts.league.toMatchDay }}</a>
            }
          </section>
        }

        <section class="card" aria-labelledby="comparison-table-title" data-testid="comparison-standing">
          <h2 id="comparison-table-title" class="section-title">{{ t.table }}</h2>
          <app-comparison-table
            [label]="t.table"
            [own]="own.name"
            [opponent]="opp.name"
            [rows]="standingRows(own, opp)"
          />
        </section>

        <section class="card" aria-labelledby="comparison-form-title" data-testid="comparison-form">
          <h2 id="comparison-form-title" class="section-title">{{ t.form }}</h2>
          <p class="secondary-text">{{ t.formHint }} {{ t.balanceLegend }}.</p>
          @for (side of [own, opp]; track side.suTeamId; let first = $first) {
            <div class="form-team" [attr.data-testid]="'comparison-form-' + (first ? 'own' : 'opponent')">
              <h3>{{ side.name }}</h3>
              @if (side.form.length === 0) {
                <p class="empty">{{ t.noMatches }}</p>
              } @else {
                <ol class="form-list" [attr.aria-label]="t.formOf(side.name)">
                  @for (m of side.form; track m.suMatchId) {
                    <li class="chip outcome" [attr.data-kind]="m.outcome" [attr.title]="playedText(m)">
                      <span aria-hidden="true">{{ t.outcomeShort[m.outcome] }}</span>
                      <span class="visually-hidden">{{ playedText(m) }}</span>
                    </li>
                  }
                </ol>
                @if (side.streak; as streak) {
                  <p class="streak" data-testid="comparison-streak">{{ t.streak[streak.outcome](streak.length) }}</p>
                }
              }
            </div>
          }
        </section>

        <section class="card" aria-labelledby="comparison-balance-title" data-testid="comparison-balance">
          <h2 id="comparison-balance-title" class="section-title">{{ t.balances }}</h2>
          <p class="secondary-text">{{ t.balancesHint }}</p>
          <app-comparison-table
            [label]="t.balances"
            [own]="own.name"
            [opponent]="opp.name"
            [rows]="balanceRows(own, opp)"
          />
        </section>

        <section class="card" aria-labelledby="comparison-goals-title" data-testid="comparison-goals">
          <h2 id="comparison-goals-title" class="section-title">{{ t.goalsSection }}</h2>
          <app-comparison-table
            [label]="t.goalsSection"
            [own]="own.name"
            [opponent]="opp.name"
            [rows]="goalRows(own, opp)"
          />
        </section>

        <section class="card" aria-labelledby="comparison-scorers-title" data-testid="comparison-scorers">
          <h2 id="comparison-scorers-title" class="section-title">{{ t.scorers }}</h2>
          <!-- The opponent first: who to watch -->
          @for (side of [opp, own]; track side.suTeamId; let first = $first) {
            <div class="scorers-team" [attr.data-testid]="'comparison-scorers-' + (first ? 'opponent' : 'own')">
              <h3>{{ t.scorersOf(side.name) }}</h3>
              @if (side.scorers.length === 0) {
                <p class="empty">{{ t.noReports }}</p>
              } @else {
                <p class="secondary-text" data-testid="comparison-reports">
                  {{ t.reports(side.reports.withReport, side.reports.matches) }}
                </p>
                <div class="scroll" tabindex="0" role="region" [attr.aria-label]="t.scorersOf(side.name)">
                  <table class="scorers" [attr.aria-label]="t.scorersOf(side.name)">
                    <thead>
                      <tr>
                        <th scope="col" class="number">{{ t.scorer.number }}</th>
                        <th scope="col" class="name">{{ t.scorer.name }}</th>
                        <th scope="col">{{ t.scorer.goals }}</th>
                        <th scope="col">{{ t.scorer.assists }}</th>
                        <th scope="col">{{ t.scorer.points }}</th>
                        <th scope="col">{{ t.scorer.recent }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (s of side.scorers; track s.name) {
                        <tr>
                          <!-- The jersey number of the latest match; a change of the number is marked -->
                          <td data-column="number" class="number">{{ s.number ?? t.none }}</td>
                          <th scope="row" class="name">
                            {{ s.fullName ?? s.name }}
                            @if (s.earlierNumbers.length > 0) {
                              <span class="chip changed" data-testid="comparison-number-changed">{{
                                t.scorer.earlier(s.earlierNumbers)
                              }}</span>
                            }
                          </th>
                          <td data-column="goals">{{ s.goals }}</td>
                          <td data-column="assists">{{ s.assists }}</td>
                          <td data-column="points" class="points">{{ s.points }}</td>
                          <td data-column="recent">{{ s.recentGoals }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </div>
          }
          <p class="secondary-text">{{ t.scorer.numberHint }} {{ t.scorer.recentHint }}</p>
        </section>

        <section class="card" aria-labelledby="comparison-h2h-title" data-testid="comparison-head-to-head">
          <h2 id="comparison-h2h-title" class="section-title">{{ t.headToHead }}</h2>
          @if (d.headToHead.matches.length === 0) {
            <p class="empty">{{ t.noHeadToHead }}</p>
          } @else {
            @let total = d.headToHead.total;
            <p class="h2h-balance" data-testid="comparison-head-to-head-balance">
              {{ t.headToHeadBalance(total.wins, total.draws, total.losses, total.goalsFor, total.goalsAgainst) }}
            </p>
            <p class="secondary-text">{{ t.headToHeadHint }}</p>
            <ul class="list" [attr.aria-label]="t.headToHead">
              @for (m of d.headToHead.matches; track m.suMatchId) {
                <li class="match" [attr.data-outcome]="m.outcome">
                  <span class="when">{{ day(m.startTime) }}</span>
                  <span class="what">{{ pairing(m, own.name) }}</span>
                  <span class="chip outcome" [attr.data-kind]="m.outcome">{{ t.outcome[m.outcome] }}</span>
                </li>
              }
            </ul>
          }
        </section>

        <section class="card" aria-labelledby="comparison-common-title" data-testid="comparison-common">
          <h2 id="comparison-common-title" class="section-title">{{ t.commonOpponents }}</h2>
          @if (d.commonOpponents.length === 0) {
            <p class="empty">{{ t.noCommonOpponents }}</p>
          } @else {
            <p class="secondary-text">{{ t.commonHint }} {{ t.balanceLegend }}.</p>
            <app-comparison-table
              [label]="t.commonOpponents"
              [what]="t.commonTeam"
              [own]="own.name"
              [opponent]="opp.name"
              [rows]="commonRows(d.commonOpponents)"
            />
          }
        </section>

        <section class="card" aria-labelledby="comparison-course-title" data-testid="comparison-course">
          <h2 id="comparison-course-title" class="section-title">{{ t.course }}</h2>
          <p class="secondary-text">{{ t.courseHint }}</p>
          <app-comparison-table
            [label]="t.course"
            [own]="own.name"
            [opponent]="opp.name"
            [rows]="courseRows(own, opp)"
          />
        </section>

        <section class="card" aria-labelledby="comparison-results-title" data-testid="comparison-results">
          <h2 id="comparison-results-title" class="section-title">{{ t.resultsOf(opp.name) }}</h2>
          @if (opp.results.length === 0) {
            <p class="empty">{{ t.noMatches }}</p>
          } @else {
            <ul class="list" [attr.aria-label]="t.resultsOf(opp.name)">
              @for (m of opp.results; track m.suMatchId) {
                <li class="match" [attr.data-outcome]="m.outcome">
                  <span class="when">{{ day(m.startTime) }}</span>
                  <span class="what">{{ pairing(m, opp.name) }}</span>
                  <span class="chip outcome" [attr.data-kind]="m.outcome">{{ t.outcome[m.outcome] }}</span>
                </li>
              }
            </ul>
          }
        </section>

        <section class="card" aria-labelledby="comparison-upcoming-title" data-testid="comparison-upcoming">
          <h2 id="comparison-upcoming-title" class="section-title">{{ t.upcomingOf(opp.name) }}</h2>
          @if (opp.upcoming.length === 0) {
            <p class="empty">{{ t.noUpcoming }}</p>
          } @else {
            <ul class="list" [attr.aria-label]="t.upcomingOf(opp.name)">
              @for (m of opp.upcoming; track m.suMatchId) {
                <li class="match">
                  <span class="when">{{ day(m.startTime) }} · {{ time(m.startTime) }}</span>
                  <span class="what">{{ m.home ? t.home(m.opponent) : t.away(m.opponent) }}</span>
                  <span class="secondary-text">{{ texts.league.venue(m.hall, m.location ?? null) }}</span>
                </li>
              }
            </ul>
          }
        </section>

        <section class="card" aria-labelledby="comparison-history-title" data-testid="comparison-history">
          <h2 id="comparison-history-title" class="section-title">{{ t.history }}</h2>
          @for (side of [opp, own]; track side.suTeamId; let first = $first) {
            <div class="history-team" [attr.data-testid]="'comparison-history-' + (first ? 'opponent' : 'own')">
              <h3>{{ side.name }}</h3>
              @if (side.history.length === 0) {
                <p class="empty">{{ t.noHistory }}</p>
              } @else {
                <ul class="list" [attr.aria-label]="t.historyOf(side.name)">
                  @for (h of side.history; track h.season) {
                    <li class="match">
                      <span class="when">{{ h.season }}</span>
                      <span class="what">{{ t.seasonLine(h.league ?? null, h.rank ?? null) }}</span>
                      @if (t.seasonExtra(h.playoff ?? null, h.cup ?? null); as extra) {
                        <span class="secondary-text">{{ extra }}</span>
                      }
                    </li>
                  }
                </ul>
              }
            </div>
          }
        </section>

        <p class="at-su">
          <a
            [href]="suTeamUrl(opp.suTeamId)"
            target="_blank"
            rel="noopener"
            data-testid="comparison-open-at-su"
            [attr.aria-label]="t.atSuLabel(opp.name)"
            >{{ t.atSu(opp.name) }}</a
          >
        </p>
      }
    </div>
  `,
  styleUrl: './team-comparison.css',
})
export class TeamComparisonPage {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  protected readonly texts = TEXTS;
  protected readonly t = TEXTS.comparison;
  protected readonly day = day;
  protected readonly time = clockTime;
  protected readonly standingRows = standingRows;
  protected readonly balanceRows = balanceRows;
  protected readonly goalRows = goalRows;
  protected readonly courseRows = courseRows;
  protected readonly commonRows = commonRows;
  protected readonly suTeamUrl = suTeamUrl;

  /** Route `/teams/:teamId/vergleich/:suTeamId` */
  readonly teamId = input.required<string>();
  /** The opponent: its team ID at swiss unihockey. */
  readonly suTeamId = input.required<string>();

  protected readonly opponentId = computed(() => Number(this.suTeamId()));
  protected readonly data = signal<TeamComparison | null>(null);
  protected readonly league = signal<League | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  /** The other teams of the table, for «Gegner». */
  protected readonly opponents = computed(() =>
    (this.league()?.table ?? [])
      .filter((r) => !r.own && r.suTeamId != null)
      .map((r) => ({ suTeamId: r.suTeamId as number, team: r.team, rank: r.rank })),
  );

  constructor() {
    effect(() => {
      const teamId = this.teamId();
      untracked(() => void this.loadLeague(teamId));
    });
    effect(() => {
      const teamId = this.teamId();
      const opponent = this.suTeamId();
      untracked(() => void this.load(teamId, opponent));
    });
  }

  protected playedText(match: ComparisonMatch): string {
    return playedText(match);
  }

  protected pairing(match: ComparisonMatch, team: string): string {
    return pairing(match, team);
  }

  protected switchOpponent(suTeamId: string): void {
    void this.router.navigate(['/teams', this.teamId(), 'vergleich', suTeamId]);
  }

  /** The table for «Gegner»; without it the comparison still works. */
  private async loadLeague(teamId: string): Promise<void> {
    this.league.set(null);
    try {
      this.league.set(await firstValueFrom(this.http.get<League>(`/api/teams/${teamId}/league`)));
    } catch {
      // no switch
    }
  }

  private async load(teamId: string, opponent: string): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    this.data.set(null);
    // Someone who switches quickly gets the opponent chosen last, not the answer that arrives last
    const current = () => this.teamId() === teamId && this.suTeamId() === opponent;
    try {
      const comparison = await firstValueFrom(
        this.http.get<TeamComparison>(`/api/teams/${teamId}/league/comparison/${encodeURIComponent(opponent)}`),
      );
      if (current()) this.data.set(comparison);
    } catch (e) {
      if (current()) this.error.set(errorStatus(e) === 404 ? this.t.notInTable : errorText(e));
    } finally {
      if (current()) this.loading.set(false);
    }
  }
}
