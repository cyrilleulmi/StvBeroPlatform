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
import type { EventSummary, Team } from '../api/types';
import { AuthService } from '../core/auth.service';
import { errorText } from '../core/error-text';
import { Icon } from '../core/icon';
import { LoadError } from '../core/load-error';
import { Scoreboard } from '../core/scoreboard';
import { TEXTS } from '../core/texts';
import { MyResponse } from './my-response';
import { EventMarkers, choosesRole, eventTitle, isOver, teamsLine } from './event-markers';
import { PreTrainingDisplay } from './pre-training';
import { TeamChipRow } from './team-chip-row';
import { yearOf, month, monthKey, eventDate, clockTime, periodText } from '../core/time';
import {
  apiTeams as teamsForApi,
  isDefault,
  lockedTeam,
  selectedTeams,
  teamOptions,
  toggleTeam as toggled,
} from './team-chips';

interface Month {
  key: string;
  name: string;
  events: EventSummary[];
}

/**
 * Tile Anwesenheit: events of all own teams, chronological (TER-13), with the own response directly
 * in the card (ANM-08) and the total counter, which updates after a response without reloading. Team chips
 * `?teams=<id>,<id>` (E-111), voluntary events `?freiwillig=aus`, «Zusatzinfos» `?zusatzinfos=aus` (TER-36) and view
 * `?ansicht=vergangen` are in the URL (docs/testability.md, rule 5). An event that is voluntary for the person is
 * titled «Freiwillig: …» and shows only title, day and counts until it is opened (TER-17, E-195).
 */
@Component({
  selector: 'app-events',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon, LoadError, MyResponse, Scoreboard, EventMarkers, PreTrainingDisplay, TeamChipRow],
  templateUrl: './events.html',
  styleUrl: './events.css',
})
export class Events {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  protected readonly texts = TEXTS;

  /** Query `?teams=<id>,<id>`: the teams that are on (E-111). */
  // eslint-disable-next-line @angular-eslint/no-input-rename -- `teams()` is the teams line of a card
  readonly chosenTeams = input<string | undefined>(undefined, { alias: 'teams' });
  /** Query `?team=<id>` of earlier links: still read as a choice of one team (E-111). */
  readonly team = input<string | undefined>();
  /** Query `?ansicht=vergangen` */
  // eslint-disable-next-line @angular-eslint/no-input-rename -- query parameter `?ansicht=` is part of the browser URL and stays German (NF-40)
  readonly view = input<string | undefined>(undefined, { alias: 'ansicht' });

  protected readonly events = signal<EventSummary[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  /** Query `?freiwillig=aus`: hide the events that are voluntary for the person (TER-17). */
  // eslint-disable-next-line @angular-eslint/no-input-rename -- query parameter `?freiwillig=` is part of the browser URL and stays German (NF-40)
  readonly optional = input<string | undefined>(undefined, { alias: 'freiwillig' });

  /** Query `?zusatzinfos=aus`: practices without time bar, place and teams (TER-36). */
  // eslint-disable-next-line @angular-eslint/no-input-rename -- query parameter `?zusatzinfos=` is part of the browser URL and stays German (NF-40)
  readonly extras = input<string | undefined>(undefined, { alias: 'zusatzinfos' });

  protected readonly past = computed(() => this.view() === 'vergangen');
  protected readonly showOptional = computed(() => this.optional() !== 'aus');
  protected readonly showExtras = computed(() => this.extras() !== 'aus');

  /** The voluntary events that are opened: closed again with the next visit of the page (E-195). */
  protected readonly expanded = signal<ReadonlySet<string>>(new Set());

  /** Events that are voluntary for the logged-in person (TER-15). */
  protected readonly optionalCount = computed(
    () => this.events().filter((t) => t.myParticipation === 'OPTIONAL').length,
  );
  protected readonly hiddenCount = computed(() => (this.showOptional() ? 0 : this.optionalCount()));
  protected readonly shown = computed(() =>
    this.showOptional()
      ? this.events()
      : this.events().filter((t) => t.myParticipation !== 'OPTIONAL'),
  );
  private readonly year = computed(() => yearOf(this.auth.me()?.now));

  /** All teams of the current season, only loaded for coaches and admins (RR-03, E-69). */
  private readonly allTeams = signal<{ id: string; name: string }[]>([]);

  /** The own teams of the current season: on by default (TER-13). */
  private readonly defaults = computed(() => (this.auth.me()?.memberships ?? []).map((z) => z.team.id));

  /** Teams that are on (E-111): from the URL, otherwise the own teams. */
  protected readonly selected = computed(() => selectedTeams(this.chosenTeams(), this.team(), this.defaults()));
  protected readonly locked = computed(() => lockedTeam(this.selected(), this.defaults()));
  /** «Überarbeiten» hands over the team if exactly one is on (TER-21). */
  protected readonly singleTeam = computed(() => (this.selected().length === 1 ? this.selected()[0] : null));
  protected readonly apiTeams = computed(() => teamsForApi(this.selected(), this.defaults()).join(','));
  /** The calendar view opens with the teams chosen here (E-187); `null` for the own teams. */
  protected readonly teamsParam = computed(() => this.apiTeams() || null);

  /**
   * The chips: the own teams; coaches and admins choose from all teams and then see that team's events even
   * without being a member (E-69). A chosen team that is not among them (a shared link) is added.
   */
  protected readonly options = computed(() => {
    const own = (this.auth.me()?.memberships ?? []).map((z) => z.team);
    const all = this.allTeams();
    const known = this.events().flatMap((t) => t.teams);
    return teamOptions(all.length > 0 ? all : own, this.selected(), known, TEXTS.events.otherTeam);
  });

  /** No chips for a person with one team only, unless the URL chose another one (as before E-111). */
  protected readonly teamChips = computed(
    () => this.options().length > 1 || !isDefault(this.selected(), this.defaults()),
  );
  protected readonly optionalChip = computed(() => this.optionalCount() > 0 || !this.showOptional());

  /** Create events: coaches (in any team) and admins (TER-11, RR-05). */
  protected readonly canCreate = computed(() => this.auth.canManage());

  /** Events grouped by month, in the order of the API. */
  protected readonly months = computed<Month[]>(() => {
    const months: Month[] = [];
    for (const t of this.shown()) {
      const key = monthKey(t.start);
      let m = months.at(-1);
      if (!m || m.key !== key) {
        m = { key, name: month(t.start), events: [] };
        months.push(m);
      }
      m.events.push(t);
    }
    return months;
  });

  constructor() {
    effect(() => {
      const teams = this.apiTeams();
      const view = this.view();
      untracked(() => void this.load(teams, view));
    });
    if (this.auth.canManage()) {
      void this.loadAllTeams();
    }
  }

  private async loadAllTeams(): Promise<void> {
    try {
      const teams = await firstValueFrom(this.http.get<Team[]>('/api/teams'));
      this.allTeams.set(teams.map((t) => ({ id: t.id, name: t.name })));
    } catch {
      // Without the list the select shows the own teams; the event list itself is not affected.
    }
  }

  protected date(iso: string): string {
    return eventDate(iso, this.year());
  }

  /** «18:30–20:00», over several days «Fr 18:00 – So 14:00» (E-158). */
  protected period(t: EventSummary): string {
    return periodText(t.start, t.end);
  }

  /** Teams of the event; the ones invited without obligation are named as such (TER-17). */
  protected teams(t: EventSummary): string {
    return teamsLine(t);
  }

  /** «Freiwillig: Training» for what is voluntary for the person (TER-17). */
  /** Player and coach in this practice: «dabei» asks as which (ANM-33). */
  protected chooseRole(t: EventSummary): boolean {
    return choosesRole(t, this.auth.me()?.memberships);
  }

  protected title(t: EventSummary): string {
    return eventTitle(t, this.auth.me()?.memberships);
  }

  protected toggle(id: string): void {
    this.expanded.update((ids) => {
      const next = new Set(ids);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  protected toggleExtras(show: boolean): void {
    void this.router.navigate(['/termine'], {
      queryParams: { zusatzinfos: show ? null : 'aus' },
      queryParamsHandling: 'merge',
    });
  }

  protected toggleOptional(show: boolean): void {
    void this.router.navigate(['/termine'], {
      queryParams: { freiwillig: show ? null : 'aus' },
      queryParamsHandling: 'merge',
    });
  }

  /**
   * Member of an involved team: only then the person can respond for themselves (ANM-01, RR-02). Coaches
   * and admins also see events of other teams (E-69), but without «Meine Antwort» (same rule as the
   * event detail page).
   */
  protected isMember(t: EventSummary): boolean {
    return t.teams.some((x) => !!x.myTeamRole);
  }

  /**
   * The next practice and the next match day of the upcoming events: their cards are filled with the colour
   * of their kind, the others only have the line on top (E-105). Cancelled events and events that are over do
   * not count.
   */
  protected readonly filled = computed(() => {
    const ids = new Set<string>();
    if (this.past()) return ids;
    const planned = this.shown().filter((t) => t.status !== 'CANCELLED' && !this.over(t));
    for (const type of ['PRACTICE', 'MATCH_DAY'] as const) {
      const first = planned.find((t) => t.type === type);
      if (first) ids.add(first.id);
    }
    return ids;
  });

  /** Over, but still in the list until the end of its day (E-188). */
  private over(t: EventSummary): boolean {
    return isOver(t, this.auth.me()?.now);
  }

  /** Why responding is no longer possible (TER-06), otherwise `null`. */
  protected lock(t: EventSummary): string | null {
    if (t.status === 'CANCELLED') return TEXTS.response.cancelled;
    return this.over(t) ? TEXTS.response.past : null;
  }

  /** Name of the list entry, e.g. «Training Di 17.11. 18:30», «Freiwillig: Training Do 19.11. 18:30». */
  protected cardName(t: EventSummary): string {
    return TEXTS.events.card(eventTitle(t, this.auth.me()?.memberships), this.date(t.start), clockTime(t.start));
  }

  protected toggleTeam(id: string, on: boolean): void {
    const params = toggled(this.selected(), id, on, this.defaults(), this.options().map((t) => t.id));
    if (!params) return;
    void this.router.navigate(['/termine'], { queryParams: params, queryParamsHandling: 'merge' });
  }

  /** After a response: fetch the own response and counters of this event again (without reloading the page). */
  protected async reload(id: string): Promise<void> {
    try {
      const updated = await firstValueFrom(this.http.get<EventSummary>(`/api/events/${id}`));
      this.events.update((list) => list.map((t) => (t.id === id ? updated : t)));
    } catch {
      // The response is saved; the card keeps its counters until the next load instead of the list going away.
    }
  }

  /** Counts the loads: a slow answer to an earlier filter must not replace the answer to the latest one. */
  private request = 0;

  protected async load(teams: string, view: string | undefined): Promise<void> {
    const nr = ++this.request;
    this.loading.set(true);
    this.error.set(null);
    try {
      let params = new HttpParams();
      for (const id of teams.split(',').filter((x) => x)) params = params.append('team', id);
      if (view === 'vergangen') params = params.set('view', 'past');
      const events = await firstValueFrom(
        this.http.get<EventSummary[]>('/api/events', { params }),
      );
      if (nr === this.request) this.events.set(events);
    } catch (e) {
      if (nr === this.request) {
        this.events.set([]);
        this.error.set(errorText(e));
      }
    } finally {
      if (nr === this.request) this.loading.set(false);
    }
  }
}
