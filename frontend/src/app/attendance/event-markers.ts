import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { EventSummary, TeamMembership } from '../api/types';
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

/** The memberships {@link eventTitle} needs: which team, and as what. */
export type Roles = readonly Pick<TeamMembership, 'team' | 'teamRole'>[];

/**
 * The person plays and coaches (in this season), and comes to this practice as a coach: she coaches a team of it
 * and plays in none of its expected teams, only in teams invited without obligation, if at all (TER-37, E-198,
 * E-199). Someone who only coaches gets no mark: for her every practice is one.
 */
export function coachingOnly(
  t: Pick<EventSummary, 'type' | 'teams' | 'optionalTeamIds'>,
  roles: Roles,
): boolean {
  if (t.type !== 'PRACTICE') return false;
  if (!roles.some((m) => m.teamRole === 'PLAYER') || !roles.some((m) => m.teamRole === 'COACH')) return false;
  const ids = new Set(t.teams.map((x) => x.id));
  const optional = new Set(t.optionalTeamIds ?? []);
  const mine = roles.filter((m) => ids.has(m.team.id));
  return (
    mine.some((m) => m.teamRole === 'COACH') &&
    !mine.some((m) => m.teamRole === 'PLAYER' && !optional.has(m.team.id))
  );
}

/**
 * Player in a team of this practice and coach in a team of it (the same or another): «dabei» asks as which
 * (ANM-33, E-199), like the backend decides it.
 */
export function choosesRole(t: Pick<EventSummary, 'type' | 'teams'>, roles: Roles = []): boolean {
  if (t.type !== 'PRACTICE') return false;
  const ids = new Set(t.teams.map((x) => x.id));
  const mine = roles.filter((m) => ids.has(m.team.id));
  return mine.some((m) => m.teamRole === 'PLAYER') && mine.some((m) => m.teamRole === 'COACH');
}

/**
 * The title of a card: what is voluntary for the person says so in front, «Freiwillig: Training» (TER-17, E-195);
 * a practice she only coaches, «Coaching: Training» (TER-37, E-198). The chip «Freiwillig» of the cards is gone.
 */
export function eventTitle(
  t: Pick<EventSummary, 'title' | 'myParticipation' | 'type' | 'teams' | 'optionalTeamIds'>,
  roles: Roles = [],
): string {
  if (coachingOnly(t, roles)) return TEXTS.participation.coachingTitle(t.title);
  return t.myParticipation === 'OPTIONAL' ? TEXTS.participation.optionalTitle(t.title) : t.title;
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
 * The markers of an event card, the same on `/termine` and the start page (E-160): «Angeheftet» (TER-26) and
 * «abgesagt» or «verschoben». The kind of event shows in the title and the colour of the card, «freiwillig» in the
 * title ({@link eventTitle}); their chips are gone (E-195). The parent puts the markers into its row of chips;
 * warnings and the pencil of the list follow there.
 */
@Component({
  selector: 'app-event-markers',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PinnedChip],
  template: `
    @let t = event();
    @if (showPinned() && pinned()) {
      <app-pinned-chip [title]="texts.events.pinnedNote" />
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
