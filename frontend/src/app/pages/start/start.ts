import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { Tile, EventSummary } from '../../api/types';
import { MyResponse } from '../../attendance/my-response';
import { EventMarkers, choosesRole, eventTitle, teamsLine } from '../../attendance/event-markers';
import { PinnedChip } from '../../attendance/pin';
import { PreTrainingDisplay } from '../../attendance/pre-training';
import { yearOf, eventDate, clockTime, periodText } from '../../core/time';
import { AuthService } from '../../core/auth.service';
import { errorText } from '../../core/error-text';
import { Icon } from '../../core/icon';
import { LoadError } from '../../core/load-error';
import { Scoreboard } from '../../core/scoreboard';
import { SuStatusNotice } from '../../core/su-status-notice';
import { TEXTS } from '../../core/texts';
import { startEvents, unanswered, unansweredIds } from './start-events';

/**
 * Start: greeting, then one list of cards sorted by date (TER-25, E-113): the practices of the week of the next
 * practice, the next match day (AUF-35) and pinned events (TER-26), each with response buttons (ANM-08) and counts;
 * then the tiles from `GET /api/tiles` (NF-11, NF-12, RR-05).
 */
@Component({
  selector: 'app-start',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon, LoadError, MyResponse, SuStatusNotice, Scoreboard, PinnedChip, PreTrainingDisplay, EventMarkers],
  templateUrl: './start.html',
  styleUrl: './start.css',
})
export class Start implements OnInit {
  private readonly http = inject(HttpClient);
  protected readonly auth = inject(AuthService);
  protected readonly texts = TEXTS;

  protected readonly tiles = signal<Tile[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  /** Upcoming events of the own teams (`GET /api/events`); what shows is chosen by {@link startEvents}. */
  private readonly events = signal<EventSummary[]>([]);
  protected readonly eventLoading = signal(true);
  protected readonly eventError = signal<string | null>(null);

  private readonly now = computed(() => this.auth.me()?.now ?? new Date().toISOString());
  private readonly year = computed(() => yearOf(this.auth.me()?.now));

  protected readonly shown = computed(() => startEvents(this.events(), this.now()));

  /**
   * The events still to answer (E-202): only these show. An answered one leaves the list a moment after its answer
   * is complete ({@link answered}), so that the pressed button and «Gespeichert» are seen.
   */
  private readonly asked = signal<ReadonlySet<string>>(new Set());
  /** How long an answered card stays before it goes. */
  private static readonly LEAVE_AFTER = 900;
  private readonly leaving = new Map<string, ReturnType<typeof setTimeout>>();
  protected readonly visible = computed(() => this.shown().events.filter((e) => this.asked().has(e.id)));
  /** The first practice that shows: it carries the week as its eyebrow. */
  protected readonly firstPracticeId = computed(
    () => this.visible().find((e) => e.type === 'PRACTICE')?.id ?? null,
  );

  /** The next practice and the next match day: filled with the colour of their kind (E-105). */
  protected readonly filled = computed(() => {
    const s = this.shown();
    return new Set([this.firstPracticeId(), ...s.matchDayIds].filter((id): id is string => !!id));
  });

  /** «Diese Woche», «Nächste Woche» or «Woche vom 30.11.» above the first practice (TER-25). */
  protected readonly weekLabel = computed(() => {
    const week = this.shown().week;
    if (!week) return '';
    if (week.kind !== 'later') return TEXTS.start.week[week.kind];
    return TEXTS.start.week.later(eventDate(`${week.monday}T12:00:00Z`, this.year()).slice(3));
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.leaving.forEach((timer) => clearTimeout(timer)));
  }

  /**
   * The answer of a card is complete (no dialog open any more): the card goes, and with the last one the list
   * gives way to «Alle Termine beantwortet». «dabei» without a word on the pre-training is not an answer yet.
   */
  protected answered(id: string, response: EventSummary['myResponse']): void {
    if (unanswered(response) || this.leaving.has(id)) return;
    this.leaving.set(
      id,
      setTimeout(() => {
        this.leaving.delete(id);
        this.asked.update((ids) => new Set([...ids].filter((x) => x !== id)));
      }, Start.LEAVE_AFTER),
    );
  }

  ngOnInit(): void {
    void this.loadEvents();
    void this.loadTiles();
  }

  protected async loadTiles(): Promise<void> {
    this.error.set(null);
    this.loading.set(true);
    try {
      this.tiles.set(await firstValueFrom(this.http.get<Tile[]>('/api/tiles')));
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.loading.set(false);
    }
  }

  /**
   * Practices keep `start-practice-<id>`, the next match day `next-match-day`; pinned events `start-pinned-<id>`; a
   * match day of today that is over `start-match-day-<id>` (E-188).
   */
  protected testId(t: EventSummary): string {
    if (t.id === this.shown().matchDayId) return 'next-match-day';
    // The next match day of another own team on the same list (E-182)
    if (this.shown().matchDayIds.includes(t.id)) return `next-match-day-${t.id}`;
    if (t.type === 'PRACTICE') return `start-practice-${t.id}`;
    return t.type === 'MATCH_DAY' && !t.pinned ? `start-match-day-${t.id}` : `start-pinned-${t.id}`;
  }

  /** «Di 17.11. · 18:30–20:00»: day and time lead, the teams follow on their own quiet line. */
  protected day(t: EventSummary): string {
    return eventDate(t.start, this.year());
  }

  /** «18:30–20:00», over several days «Fr 18:00 – So 14:00» (E-158). */
  protected period(t: EventSummary): string {
    return periodText(t.start, t.end);
  }

  /** «Team 1 + Team 2 (freiwillig)», as on `/termine` (E-160). */
  protected teamNames(t: EventSummary): string {
    return teamsLine(t);
  }

  /** Without a team the start page says so instead of «Keine kommenden Termine» (N13). */
  protected readonly emptyText = computed(() =>
    (this.auth.me()?.memberships ?? []).length === 0 ? TEXTS.teams.empty : TEXTS.start.noEvent,
  );

  /** «Freiwillig: Spieltag» for what is voluntary for the person, as on `/termine` (TER-17). */
  /** Player and coach in this practice: «dabei» asks as which (ANM-33). */
  protected chooseRole(t: EventSummary): boolean {
    return choosesRole(t, this.auth.me()?.memberships);
  }

  protected title(t: EventSummary): string {
    return eventTitle(t, this.auth.me()?.memberships);
  }

  protected cardName(t: EventSummary): string {
    return TEXTS.events.card(eventTitle(t, this.auth.me()?.memberships), eventDate(t.start, this.year()), clockTime(t.start));
  }

  /** After a response: reload the counters of this event without reloading the page (F-13 K3). */
  protected async reload(id: string): Promise<void> {
    try {
      const updated = await firstValueFrom(this.http.get<EventSummary>(`/api/events/${id}`));
      this.events.update((list) => list.map((t) => (t.id === id ? updated : t)));
    } catch {
      // The response is saved; the card keeps its counters until the next load instead of the list going away.
    }
  }

  protected async loadEvents(): Promise<void> {
    this.eventError.set(null);
    this.eventLoading.set(true);
    try {
      const events = await firstValueFrom(this.http.get<EventSummary[]>('/api/events'));
      this.events.set(events);
      this.asked.set(new Set(unansweredIds(startEvents(events, this.now()))));
    } catch (e) {
      this.eventError.set(errorText(e));
    } finally {
      this.eventLoading.set(false);
    }
  }
}
