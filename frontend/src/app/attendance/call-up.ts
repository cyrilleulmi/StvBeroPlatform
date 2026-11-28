import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { CallUp as CallUpData, PersonSummary, EventDetail } from '../api/types';
import { AuthService } from '../core/auth.service';
import { errorStatus, errorText } from '../core/error-text';
import { Icon } from '../core/icon';
import { TEXTS } from '../core/texts';
import { RESPONSE_ICON, responseKey } from './response';
import { yearOf, eventDate, clockTime } from '../core/time';
import { Warnings } from './warnings';
import { showModal } from '../core/dialog';
import { ConfirmDialog } from '../core/confirm-dialog';
import { FEATURES } from '../core/features';
import { KeepsUnsavedChanges, askToLeave } from '../core/unsaved-changes';
import {
  PendingCallUp,
  changeOf,
  changedNames,
  countWith,
  shownCalledUp,
  withWish,
} from './call-up-changes';

type Entry = CallUpData['groups'][number]['entries'][number];

/**
 * Call-up of a match day (`/termine/:eventId/aufgebot`, coaches and admins only): all players of the
 * team by line with response status, the selection saves immediately, publishing with confirmation
 * (AUF-21 to AUF-25, AUF-28).
 */
@Component({
  selector: 'app-call-up',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:beforeunload)': 'warnUnsaved($event)' },
  imports: [RouterLink, Icon, Warnings, ConfirmDialog],
  template: `
    <div class="header">
      <a class="back" [routerLink]="['/termine', eventId()]">{{ t.toEvent }}</a>
      <h1>{{ t.title }}</h1>
      @if (event(); as ev) {
        <p class="secondary-text">
          {{ ev.title }} {{ date(ev.start) }} · {{ time(ev.start) }} · {{ teamName() }}
        </p>
      }
    </div>
    @if (message(); as m) {
      <p class="message-success" role="status">{{ m }}</p>
    }
    @if (error(); as m) {
      <p class="message-error" role="alert">{{ m }}</p>
    }
    <div class="sections" [attr.aria-busy]="loading() ? 'true' : null">
      @if (loading()) {
        <p class="empty">{{ texts.common.loading }}</p>
      } @else if (callUp(); as a) {
        <!-- Current ranks of the league table, to decide the call-up (AUF-34) -->
        @if (event(); as ev) {
          @if (ev.standing || hasRanks()) {
            <section class="card ranks" aria-labelledby="call-up-ranks-title" data-testid="call-up-ranks">
              <h2 id="call-up-ranks-title" class="section-title">{{ texts.standings.title }}</h2>
              @if (ev.standing; as st) {
                <p data-testid="standing">
                  <strong>{{ texts.standings.own(st.rank, st.teams) }}</strong>
                  @if (st.league) {
                    · {{ texts.standings.league(st.league, st.group) }}
                  }
                </p>
              }
              <ul class="list" aria-labelledby="call-up-ranks-title">
                @for (m of ev.matches ?? []; track m.id) {
                  <li class="row rank-row">
                    <span>{{ time(m.startTime) }} · {{ m.opponent }}</span>
                    @if (m.opponentRank; as rank) {
                      <span class="secondary-text">{{ texts.standings.opponent(rank) }}</span>
                    }
                  </li>
                }
              </ul>
            </section>
          }
        }
        <section class="card state" aria-labelledby="call-up-state-title">
          <h2 id="call-up-state-title" class="section-title">{{ texts.matchDay.callUp }}</h2>
          <p class="status-row">
            <span class="chip" [attr.data-kind]="a.status.toLowerCase()" data-testid="call-up-status">{{
              statusText(a)
            }}</span>
            <span class="count-text" data-testid="call-up-count">{{ t.count(count(a)) }}</span>
          </p>
          <!-- From the selection, updated with every change (F-16) -->
          <app-warnings [warnings]="a.warnings" [calledUp]="true" testId="call-up-warnings" />
          @if (!editable()) {
            <p class="message-notice">{{ t.notEditable }}</p>
          } @else if (a.status === 'PUBLISHED') {
            <p class="secondary-text">{{ collect() ? t.publishedNoticeTogether : t.publishedNotice }}</p>
          } @else {
            <p class="secondary-text">{{ t.draftNotice }}</p>
            <div>
              <button
                type="button"
                class="button button-primary"
                data-testid="call-up-publish"
                [disabled]="running() || (a.calledUpCount ?? 0) === 0"
                [attr.aria-describedby]="(a.calledUpCount ?? 0) === 0 ? 'call-up-empty' : null"
                (click)="openDialog()"
              >
                {{ t.publish }}
              </button>
              @if ((a.calledUpCount ?? 0) === 0) {
                <p class="secondary-text" id="call-up-empty">{{ t.empty }}</p>
              }
            </div>
          }
        </section>

        <section class="card selection" data-testid="call-up-selection" aria-labelledby="call-up-selection-title">
          <h2 id="call-up-selection-title" class="section-title">{{ t.selection }}</h2>
          <p class="secondary-text">{{ collect() ? t.selectionHintTogether : t.selectionHint }}</p>
          @for (g of a.groups; track g.groupId ?? 'no-line') {
            <fieldset class="group">
              <legend>{{ g.name }}</legend>
              <ul class="people">
                @for (e of g.entries; track e.person.id) {
                  <li
                    class="person"
                    [attr.data-testid]="'call-up-person-' + e.person.id"
                    [attr.data-response]="e.response.status"
                    [attr.data-called-up]="shown(e)"
                    [attr.data-changed]="changed(e) ? 'true' : null"
                  >
                    <label class="selection-row">
                      <input
                        type="checkbox"
                        [checked]="shown(e)"
                        [disabled]="running() || !editable()"
                        [attr.aria-busy]="runningPerson() === e.person.id ? 'true' : null"
                        [attr.aria-describedby]="'call-up-response-' + e.person.id"
                        (change)="toggle(e.person, $any($event.target))"
                      />
                      <span class="person-name">{{ name(e.person) }}</span>
                      @if (changed(e)) {
                        <span class="secondary-text">({{ t.pendingMark }})</span>
                      }
                    </label>
                    <span class="response" [id]="'call-up-response-' + e.person.id">
                      <span class="symbol" [attr.data-kind]="key(e.response.status)" aria-hidden="true">
                        <app-icon [name]="icon[e.response.status]" [size]="14" />
                      </span>
                      <span class="status-text">{{ texts.response.status[e.response.status] }}</span>
                      @if (e.response.comment; as k) {
                        <span class="secondary-text comment">«{{ k }}»</span>
                      }
                    </span>
                  </li>
                }
              </ul>
            </fieldset>
          } @empty {
            <p class="empty">{{ t.noPlayers }}</p>
          }
          <!-- Published: the changes wait here and are saved together (E-152) -->
          @if (pendingCount() > 0) {
            <div class="save-bar" data-testid="call-up-changes">
              <p class="count-text" data-testid="call-up-unsaved">{{ t.unsaved(pendingCount()) }}</p>
              <button
                type="button"
                class="button button-primary"
                data-testid="call-up-save"
                [disabled]="running()"
                (click)="askToSave(a)"
              >
                {{ t.saveChanges }}
              </button>
              <button
                type="button"
                class="button button-secondary"
                data-testid="call-up-discard"
                [disabled]="running()"
                (click)="discard()"
              >
                {{ t.discard }}
              </button>
            </div>
          }
        </section>
      }
    </div>
    <app-confirm-dialog #saveDialog testId="call-up-save-dialog" />
    <app-confirm-dialog #leaveDialog testId="leave-dialog" />

    <dialog
      #dialog
      class="card dialog"
      aria-modal="true"
      aria-labelledby="call-up-dialog-title"
      aria-describedby="call-up-dialog-text call-up-dialog-warnings"
    >
      <div class="form">
        <h2 id="call-up-dialog-title">{{ t.dialogTitle }}</h2>
        <p id="call-up-dialog-text">{{ t.dialogText(callUp()?.calledUpCount ?? 0, teamName()) }}</p>
        <!-- Publishing with warnings is allowed; the dialog repeats them (F-16, criterion 3) -->
        <div id="call-up-dialog-warnings">
          @if (callUp()?.warnings; as w) {
            <app-warnings
              [warnings]="w"
              [calledUp]="true"
              [title]="texts.warnings.dialog"
              testId="call-up-dialog-warnings"
            />
          }
        </div>
        <div class="dialog-buttons">
          <button
            type="button"
            class="button button-primary button-small"
            [disabled]="running()"
            [attr.aria-busy]="running() ? 'true' : null"
            (click)="publish()"
          >
            {{ t.publish }}
          </button>
          <button
            type="button"
            class="button button-secondary button-small"
            [disabled]="running()"
            (click)="closeDialog()"
          >
            {{ t.cancel }}
          </button>
        </div>
      </div>
    </dialog>
  `,
  styleUrls: ['./overview.css', './call-up.css'],
})
export class CallUpPage implements KeepsUnsavedChanges {
  private readonly changes = inject(ChangeDetectorRef);
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  protected readonly texts = TEXTS;
  protected readonly t = TEXTS.callUp;
  protected readonly icon = RESPONSE_ICON;
  protected readonly key = responseKey;
  protected readonly time = clockTime;

  /** Route `/termine/:eventId/aufgebot` */
  readonly eventId = input.required<string>();

  protected readonly event = signal<EventDetail | null>(null);
  protected readonly callUp = signal<CallUpData | null>(null);
  protected readonly loading = signal(true);
  protected readonly running = signal(false);
  protected readonly runningPerson = signal<string | null>(null);
  protected readonly message = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  private readonly year = computed(() => yearOf(this.auth.me()?.now));

  protected readonly teamName = computed(() => this.event()?.teams[0]?.name ?? '');
  /** At least one opponent has a rank in the league table (AUF-34). */
  protected readonly hasRanks = computed(() =>
    (this.event()?.matches ?? []).some((m) => m.opponentRank != null),
  );

  /** Planned and not past (TER-06); `canEdit` is true for coaches and admins exactly then. */
  protected readonly editable = computed(() => this.event()?.canEdit === true);

  constructor() {
    effect(() => {
      const id = this.eventId();
      untracked(() => void this.load(id));
    });
  }

  protected date(iso: string): string {
    return eventDate(iso, this.year());
  }

  protected name(p: PersonSummary): string {
    return `${p.firstName} ${p.lastName}`;
  }

  protected statusText(a: CallUpData): string {
    if (a.status === 'PUBLISHED' && a.publishedAt) {
      return this.t.publishedAt(this.date(a.publishedAt), clockTime(a.publishedAt));
    }
    return this.t.status[a.status];
  }

  /** Published, editable and switched on: changes wait for «Änderungen speichern und mitteilen» (E-152). */
  protected readonly collect = computed(
    () => FEATURES.callUpSaveTogether && this.editable() && this.callUp()?.status === 'PUBLISHED',
  );
  protected readonly pending = signal<PendingCallUp>({});
  protected readonly pendingCount = computed(() => Object.keys(this.pending()).length);
  private readonly saveDialog = viewChild<ConfirmDialog>('saveDialog');
  private readonly leaveDialog = viewChild<ConfirmDialog>('leaveDialog');

  protected shown(e: Entry): boolean {
    return shownCalledUp(this.pending(), e.person.id, e.calledUp);
  }

  protected changed(e: Entry): boolean {
    return this.pending()[e.person.id] !== undefined;
  }

  protected count(a: CallUpData): number {
    return countWith(a, this.pending());
  }

  /** Closing or reloading the tab with unsaved changes asks first (the browser shows its own text). */
  protected warnUnsaved(domEvent: BeforeUnloadEvent): void {
    if (this.pendingCount() > 0) domEvent.preventDefault();
  }

  /** Leaving in the app with unsaved changes asks the same (route guard, E-153). */
  canLeave(): boolean | Promise<boolean> {
    return askToLeave(this.pendingCount() > 0 && !this.running(), this.leaveDialog());
  }

  /**
   * A draft saves right away (AUF-21, AUF-22), a published call-up only collects the change (E-152). If saving
   * fails, the old selection stays.
   */
  protected async toggle(person: PersonSummary, field: HTMLInputElement): Promise<void> {
    const a = this.callUp();
    if (!a || this.running()) {
      field.checked = !field.checked;
      return;
    }
    const yes = field.checked;
    this.message.set(null);
    this.error.set(null);
    if (this.collect()) {
      const stored = a.groups.flatMap((g) => g.entries).some((e) => e.person.id === person.id && e.calledUp);
      this.pending.update((p) => withWish(p, person.id, stored, yes));
      return;
    }
    this.running.set(true);
    this.runningPerson.set(person.id);
    try {
      // Only this player changes, so two coaches do not undo each other (E-151)
      this.callUp.set(await this.change(yes ? [person.id] : [], yes ? [] : [person.id]));
      this.message.set(this.t.saved(this.name(person), yes));
    } catch (e) {
      field.checked = !yes;
      this.error.set(errorText(e));
    } finally {
      this.running.set(false);
      this.runningPerson.set(null);
    }
  }

  /** Confirmation naming who is added and who is removed, then everything in one request (E-152). */
  protected askToSave(a: CallUpData): void {
    const { added, removed } = changedNames(a, this.pending());
    this.saveDialog()?.ask({
      title: this.t.saveTitle,
      text: this.t.saveText(added, removed),
      confirm: this.t.saveConfirm,
      action: () => this.saveChanges(),
    });
  }

  protected discard(): void {
    this.pending.set({});
    this.error.set(null);
    this.message.set(this.t.discarded);
  }

  private async saveChanges(): Promise<void> {
    const { add, remove } = changeOf(this.pending());
    this.running.set(true);
    this.message.set(null);
    this.error.set(null);
    try {
      this.callUp.set(await this.change(add, remove));
      this.pending.set({});
      this.message.set(this.t.changesSaved);
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.running.set(false);
    }
  }

  private change(add: string[], remove: string[]): Promise<CallUpData> {
    return firstValueFrom(
      this.http.post<CallUpData>(`/api/events/${this.eventId()}/call-up/change`, { add, remove }),
    );
  }

  protected openDialog(): void {
    showModal(this.dialog()?.nativeElement, this.changes);
  }

  protected closeDialog(): void {
    this.dialog()?.nativeElement.close();
  }

  /** Publish after confirmation (AUF-23, AUF-24). */
  protected async publish(): Promise<void> {
    if (this.running()) return;
    this.running.set(true);
    this.message.set(null);
    this.error.set(null);
    try {
      const updated = await firstValueFrom(
        this.http.post<CallUpData>(`/api/events/${this.eventId()}/call-up/publish`, null),
      );
      this.callUp.set(updated);
      this.closeDialog();
      this.message.set(this.t.published);
    } catch (e) {
      this.closeDialog();
      this.error.set(errorText(e));
    } finally {
      this.running.set(false);
    }
  }

  private async load(id: string): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    this.event.set(null);
    this.callUp.set(null);
    this.pending.set({});
    try {
      const event = await firstValueFrom(this.http.get<EventDetail>(`/api/events/${id}`));
      this.event.set(event);
      // Permissions and type first from the event: so without permission no 403 request is made.
      if (event.type !== 'MATCH_DAY') {
        this.error.set(this.t.matchDayOnly);
        return;
      }
      // A match day whose variant makes no call-up works with the responses alone (VAR-06, AUF-33)
      if (event.variant?.callUp === false) {
        this.error.set(this.t.noCallUp);
        return;
      }
      const coach = event.teams.some((t) => t.myTeamRole === 'COACH');
      // Coach rights also come from a special permission for this event (RR-09)
      if (!coach && !this.auth.canManage() && !event.myGrant) {
        this.error.set(TEXTS.common.noPermission);
        return;
      }
      this.callUp.set(
        await firstValueFrom(this.http.get<CallUpData>(`/api/events/${id}/call-up`)),
      );
    } catch (e) {
      const status = errorStatus(e);
      if (status === 404 || status === 400) {
        this.error.set(TEXTS.events.notFound);
      } else {
        // 409 says why: not a match day, or no call-up in the variant (VAR-06)
        this.error.set(errorText(e));
      }
    } finally {
      this.loading.set(false);
    }
  }
}
