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
import { AchievementsPort } from '../../shared/achievements-port';
import { NotificationsService } from '../../core/notifications.service';
import { Scoreboard } from '../../core/scoreboard';
import { SuStatusNotice } from '../../core/su-status-notice';
import { TEXTS } from '../../core/texts';
import { startEvents, unanswered, unansweredIds } from './start-events';

/**
 * Start: greeting, then one list of cards sorted by date (TER-25, E-203): every event of the next seven days, the
 * next match day (AUF-35), every other event and the pinned ones (TER-26). An event still to answer is an open card
 * with response buttons (ANM-08) and counts; an answered one is folded to one line with its answer and a button
 * that opens it again. Then the tiles from `GET /api/tiles` (NF-11, NF-12, RR-05).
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
  protected readonly achievements = inject(AchievementsPort);
  protected readonly texts = TEXTS;

  /** Unread notifications for the bell next to the greeting (E-204); the shell keeps the number fresh. */
  protected readonly unread = inject(NotificationsService).unread;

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
   * The cards that are open (E-203): the events still to answer, and an answered one while the person changes her
   * answer. Every other card is folded to one line with its answer. Kept apart from the responses, so that a card
   * only folds when its answer is complete, not under a dialog that is still open.
   */
  private readonly open = signal<ReadonlySet<string>>(new Set());
  /** A moment in which the pressed button is seen before the card folds. */
  private static readonly FOLD_AFTER = 280;
  private readonly folding = new Map<string, ReturnType<typeof setTimeout>>();

  /**
   * The next practice and the next match day: they keep the large title (E-105). Every card is filled with the colour
   * of its kind since E-204.
   */
  protected readonly next = computed(() => {
    const s = this.shown();
    return new Set([s.firstPracticeId, ...s.matchDayIds].filter((id): id is string => !!id));
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.folding.forEach((timer) => clearTimeout(timer)));
  }

  protected folded(t: EventSummary): boolean {
    return !this.open().has(t.id);
  }

  /** An answered event can be opened and folded again; one that is over or unanswered cannot. */
  protected canToggle(t: EventSummary): boolean {
    return !this.shown().overIds.includes(t.id) && !unanswered(t.myResponse);
  }

  /** The pencil of a folded card opens it to change the answer; the arrow of an open one folds it again. */
  protected toggle(id: string): void {
    this.open.update((ids) => {
      const next = new Set(ids);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  /**
   * The answer of a card is complete (no dialog open any more): the card folds to its line. «dabei» without a word
   * on the pre-training is not an answer yet. The focus goes to the button that opens the card again, because the
   * pressed button is folded away.
   */
  protected answered(id: string, response: EventSummary['myResponse']): void {
    if (unanswered(response) || this.folding.has(id)) return;
    this.folding.set(
      id,
      setTimeout(() => {
        this.folding.delete(id);
        this.open.update((ids) => new Set([...ids].filter((x) => x !== id)));
        setTimeout(() => {
          const inCard = document.activeElement?.closest(`[data-event="${id}"]`);
          if (inCard || document.activeElement === document.body) document.getElementById(`start-toggle-${id}`)?.focus();
        });
      }, Start.FOLD_AFTER),
    );
  }

  /** The answer of a folded card as an icon: «dabei» (two ticks with the pre-training), «nicht dabei», «vielleicht». */
  protected answerIcon(t: EventSummary): string {
    const r = t.myResponse;
    if (r.status === 'ATTENDING') return r.preTraining === 'ATTENDING' ? 'check-check' : 'check';
    if (r.status === 'DECLINED') return 'x';
    return r.status === 'MAYBE' ? 'circle-help' : 'circle-dashed';
  }

  protected answerText(t: EventSummary): string {
    return TEXTS.start.answer(TEXTS.response.status[t.myResponse.status]);
  }

  /** «Di 17.11. · 18:30» on the line of a folded card. */
  protected when(t: EventSummary): string {
    return `${eventDate(t.start, this.year())} · ${clockTime(t.start)}`;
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
   * match day that is not the next one `start-match-day-<id>`; another event that is not pinned `start-event-<id>`.
   */
  protected testId(t: EventSummary): string {
    if (t.id === this.shown().matchDayId) return 'next-match-day';
    // The next match day of another own team on the same list (E-182)
    if (this.shown().matchDayIds.includes(t.id)) return `next-match-day-${t.id}`;
    if (t.type === 'PRACTICE') return `start-practice-${t.id}`;
    if (t.pinned) return `start-pinned-${t.id}`;
    return t.type === 'MATCH_DAY' ? `start-match-day-${t.id}` : `start-event-${t.id}`;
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
      this.open.set(new Set(unansweredIds(startEvents(events, this.now()))));
    } catch (e) {
      this.eventError.set(errorText(e));
    } finally {
      this.eventLoading.set(false);
    }
  }
}
