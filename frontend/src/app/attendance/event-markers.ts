import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { EventSummary } from '../api/types';
import { AuthService } from '../core/auth.service';
import { TEXTS } from '../core/texts';
import { PinnedChip } from './pin';

/** «Team 1 + Team 2 (freiwillig)»: the teams invited without obligation are named as such (TER-17). */
export function teamsLine(t: Pick<EventSummary, 'teams' | 'optionalTeamIds'>): string {
  const optional = t.optionalTeamIds ?? [];
  return TEXTS.events.joinTeams(
    t.teams.map((x) =>
      optional.includes(x.id) ? TEXTS.participation.optionalTeam(x.name) : x.name,
    ),
  );
}

/**
 * The event has ended (TER-06). It stays in the list of the upcoming events and on the start page until the end of
 * its day (E-188), but nobody responds any more. Without a clock it counts as not over.
 */
export function isOver(t: Pick<EventSummary, 'end'>, now: string | undefined): boolean {
  return !!now && Date.parse(t.end) <= Date.parse(now);
}

/**
 * The event stands on the start page now (TER-26, E-160): pinned, planned and not over. A cancelled or past event
 * keeps its flag in the API, but «Angeheftet» would no longer be true.
 */
export function pinnedNow(
  t: Pick<EventSummary, 'pinned' | 'status' | 'end'>,
  now: string | undefined,
): boolean {
  if (!t.pinned || t.status === 'CANCELLED') return false;
  return !isOver(t, now);
}

/**
 * The markers of an event card, the same on `/termine` and the start page (E-160): the kind of event (VAR-05),
 * «Angeheftet» (TER-26), «freiwillig» (TER-17) and «abgesagt» or «verschoben». The parent puts them into its row of
 * chips; warnings and the pencil of the list follow there.
 */
@Component({
  selector: 'app-event-markers',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PinnedChip],
  template: `
    @let t = event();
    @if (t.variant; as v) {
      <span class="tag-chip" data-testid="event-variant" [attr.data-tag]="v.color">{{
        v.name
      }}</span>
    }
    @if (showPinned() && pinned()) {
      <app-pinned-chip [title]="texts.events.pinnedNote" />
    }
    @if (t.myParticipation === 'OPTIONAL') {
      <span class="chip" data-kind="optional" data-testid="event-optional">{{
        texts.participation.optional
      }}</span>
    }
    @if (t.status === 'CANCELLED') {
      <span class="chip" data-kind="cancelled" data-testid="event-status">{{
        texts.events.cancelled
      }}</span>
    } @else if (t.rescheduled) {
      <span class="chip" data-kind="rescheduled" data-testid="event-status">{{
        texts.events.rescheduled
      }}</span>
    }
  `,
  styles: `
    :host {
      display: contents;
    }

    .chip[data-kind='cancelled'] {
      background: var(--coral-soft);
    }

    .chip[data-kind='rescheduled'] {
      background: var(--mustard-soft);
    }

    /* TER-17: voluntary for the person, as an outlined chip so that it differs from the kinds of events */
    .chip[data-kind='optional'] {
      background: transparent;
      border: 1.5px dashed var(--muted);
      color: var(--muted);
      padding: 0.5px 9px;
    }
  `,
})
export class EventMarkers {
  private readonly auth = inject(AuthService);
  protected readonly texts = TEXTS;

  readonly event = input.required<EventSummary>();
  /** The start page shows «Angeheftet» above the card instead. */
  readonly showPinned = input(true);

  protected readonly pinned = computed(() => pinnedNow(this.event(), this.auth.me()?.now));
}
