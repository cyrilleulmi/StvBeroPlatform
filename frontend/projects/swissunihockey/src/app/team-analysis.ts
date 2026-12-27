import { HttpClient, HttpParams } from '@angular/common/http';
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
import type { AnalysisMatch, AnalysisRangeKind, League, TeamAnalysis } from '@stv/api/types';
import { errorText } from '@stv/core/error-text';
import { Icon } from '@stv/core/icon';
import { TEXTS } from '@stv/core/texts';
import { clockTime, parts, weekday } from '@stv/core/time';
import {
  RANGE_COUNTS,
  RANGE_KINDS,
  rangeFromQuery,
  rangeQuery,
  withKind,
  type RangeChoice,
} from './analysis-range';
import {
  balanceRows,
  commonRows,
  courseRows,
  goalRows,
  pairing,
  perMatch,
  playedText,
  standingRows,
} from './analysis-rows';
import { AnalysisTable } from './analysis-table';
import { suTeamIdFrom, suTeamUrl } from './su-team-url';

const two = (n: number) => String(n).padStart(2, '0');

/** «Sa 07.11.2026» */
function day(iso: string): string {
  const p = parts(iso);
  return `${weekday(p)} ${two(p.day)}.${two(p.month)}.${p.year}`;
}

/**
 * «Teamanalyse» (`/teams/:teamId/analyse/:suTeamId`, SUH-17): a team of swiss unihockey over a time span, for
 * preparing a match. Opened from the table and the matches of the league overview and from the matches of a match
 * day; any other team by its team ID or a link of swissunihockey.ch. «Zeitraum» chooses the matches the figures
 * count (`?zeitraum=`, `?anzahl=`, the last ten matches without a choice), «Mit <Team> vergleichen» puts the own
 * team next to it (`?vergleich=an`). Without a team in the URL the page only asks for one. Everything comes from
 * swiss unihockey; the first view of a team loads its matches and match reports and takes a moment.
 */
@Component({
  selector: 'app-team-analysis',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AnalysisTable, Icon],
  templateUrl: './team-analysis.html',
  styleUrl: './team-analysis.css',
})
export class TeamAnalysisPage {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  protected readonly texts = TEXTS;
  protected readonly t = TEXTS.analysis;
  protected readonly kinds = RANGE_KINDS;
  protected readonly day = day;
  protected readonly time = clockTime;
  protected readonly standingRows = standingRows;
  protected readonly balanceRows = balanceRows;
  protected readonly goalRows = goalRows;
  protected readonly courseRows = courseRows;
  protected readonly commonRows = commonRows;
  protected readonly perMatch = perMatch;
  protected readonly suTeamUrl = suTeamUrl;

  /** Route `/teams/:teamId/analyse/:suTeamId` */
  readonly teamId = input.required<string>();
  /** The analysed team: its team ID at swiss unihockey. Missing on `/teams/:teamId/analyse`. */
  readonly suTeamId = input<string | undefined>();
  /** Query `?zeitraum=spiele|saisons|saison` */
  readonly zeitraum = input<string | undefined>();
  /** Query `?anzahl=<n>`: how many matches or seasons */
  readonly anzahl = input<string | undefined>();
  /** Query `?vergleich=an`: the own team next to the analysed one */
  readonly vergleich = input<string | undefined>();
  /** Query `?cup=aus`: without the cup matches (E-201) */
  readonly cup = input<string | undefined>();

  protected readonly analysedId = computed(() => suTeamIdFrom(this.suTeamId() ?? ''));
  protected readonly range = computed(() => rangeFromQuery(this.zeitraum(), this.anzahl()));
  protected readonly comparing = computed(() => this.vergleich() === 'an');
  protected readonly withoutCup = computed(() => this.cup() === 'aus');

  protected readonly data = signal<TeamAnalysis | null>(null);
  protected readonly league = signal<League | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly otherError = signal(false);
  /**
   * The own team, if it can be put next to the analysed one; `null` otherwise. Kept while another time span loads,
   * so that «Mit <Team> vergleichen» does not come and go.
   */
  protected readonly compareWith = signal<string | null>(null);

  /** The teams of the own table, the own team included, for «Team». */
  protected readonly teams = computed(() =>
    (this.league()?.table ?? [])
      .filter((r) => r.suTeamId != null)
      .map((r) => ({
        suTeamId: r.suTeamId as number,
        label: r.own ? this.t.ownTeamOption(r.rank, r.team) : this.t.teamOption(r.rank, r.team),
      })),
  );
  protected readonly inTable = computed(() => this.teams().some((o) => o.suTeamId === this.analysedId()));
  /** How the select names a team from outside of the table. */
  protected readonly outsideName = computed(() => {
    const d = this.data();
    return d && d.team.suTeamId === this.analysedId() ? d.team.name : this.t.otherOption;
  });

  /** Label and limit of «Anzahl»; `null` for «Nur diese Saison». */
  protected readonly countLimits = computed(() => {
    const kind = this.range().kind;
    return kind === 'SEASON' ? null : { label: this.t.count[kind], max: RANGE_COUNTS[kind].max };
  });

  constructor() {
    effect(() => {
      const teamId = this.teamId();
      untracked(() => void this.loadLeague(teamId));
    });
    effect(() => {
      const teamId = this.teamId();
      const analysed = this.analysedId();
      const range = this.range();
      const compare = this.comparing();
      const cup = !this.withoutCup();
      untracked(() => void this.load(teamId, analysed, range, compare, cup));
    });
  }

  protected playedText(match: AnalysisMatch): string {
    return playedText(match);
  }

  protected pairing(match: AnalysisMatch, team: string): string {
    return pairing(match, team);
  }

  protected openTeam(suTeamId: string): void {
    if (!suTeamId) return;
    void this.router.navigate(['/teams', this.teamId(), 'analyse', suTeamId], { queryParamsHandling: 'preserve' });
  }

  /** «Analysieren»: the team ID typed in, or the one in a pasted link of swissunihockey.ch. */
  protected openOther(event: Event, text: string): void {
    event.preventDefault();
    const id = suTeamIdFrom(text);
    this.otherError.set(id === null);
    if (id !== null) this.openTeam(String(id));
  }

  protected setKind(kind: AnalysisRangeKind): void {
    this.navigate(rangeQuery(withKind(kind)));
  }

  protected setCount(field: HTMLInputElement): void {
    const kind = this.range().kind;
    if (kind === 'SEASON') return;
    // The same reading as from the URL: a count out of range is brought into it, and the field shows it
    const choice = rangeFromQuery(RANGE_KINDS.find((k) => k.kind === kind)?.param, field.value);
    field.value = String(choice.count);
    this.navigate(rangeQuery(choice));
  }

  protected toggleCompare(): void {
    this.navigate({ vergleich: this.comparing() ? null : 'an' });
  }

  protected toggleCup(): void {
    this.navigate({ cup: this.withoutCup() ? null : 'aus' });
  }

  private navigate(queryParams: Record<string, string | number | null>): void {
    const id = this.analysedId();
    void this.router.navigate(['/teams', this.teamId(), 'analyse', ...(id === null ? [] : [id])], {
      queryParams,
      queryParamsHandling: 'merge',
    });
  }

  /** The table for «Team»; without it the analysis still works. */
  private async loadLeague(teamId: string): Promise<void> {
    this.league.set(null);
    try {
      this.league.set(await firstValueFrom(this.http.get<League>(`/api/teams/${teamId}/league`)));
    } catch {
      // no select
    }
  }

  /** Counts the loads: someone who switches quickly gets the choice made last, not the answer that arrives last. */
  private request = 0;
  /** The team of the last load: «Mit <Team> vergleichen» only stays while the same team is analysed. */
  private loadedFor: string | null = null;

  private async load(
    teamId: string,
    analysed: number | null,
    range: RangeChoice,
    compare: boolean,
    cup: boolean,
  ): Promise<void> {
    const nr = ++this.request;
    this.error.set(null);
    this.data.set(null);
    const key = `${teamId}/${analysed}`;
    if (key !== this.loadedFor) this.compareWith.set(null);
    this.loadedFor = key;
    if (analysed === null) {
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    try {
      let params = new HttpParams().set('range', range.kind);
      if (range.kind !== 'SEASON') params = params.set('count', range.count);
      if (compare) params = params.set('compare', true);
      if (!cup) params = params.set('cup', false);
      const analysis = await firstValueFrom(
        this.http.get<TeamAnalysis>(`/api/teams/${teamId}/analysis/${analysed}`, { params }),
      );
      if (nr === this.request) {
        this.data.set(analysis);
        this.compareWith.set(analysis.comparable ? analysis.teamName : null);
      }
    } catch (e) {
      if (nr === this.request) {
        this.error.set(errorText(e));
        this.compareWith.set(null);
      }
    } finally {
      if (nr === this.request) this.loading.set(false);
    }
  }
}
