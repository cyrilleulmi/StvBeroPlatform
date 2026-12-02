import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type {
  EventResponse,
  ResponseStatus,
  PersonSummary,
  Overview as OverviewData,
} from '../api/types';
import { NgTemplateOutlet } from '@angular/common';
import { fieldErrorsOf, errorText } from '../core/error-text';
import { Icon } from '../core/icon';
import { Scoreboard } from '../core/scoreboard';
import { TEXTS } from '../core/texts';
import { RESPONSE_ICON, ResponseService, responseKey } from './response';
import { ChoiceKey, choiceInput, chosenKey, onBehalfChoices } from './response-choice';
import { Warnings } from './warnings';
import { showModal } from '../core/dialog';
import { Avatar } from '../achievements/avatar';
import { Mascots } from '../achievements/mascots';
import { MvpMarks } from '../achievements/mvp';

interface Target {
  person: PersonSummary;
  response: EventResponse;
}

/**
 * Overview of an event (ANM-20 to ANM-32): total counter, per team counters and groups (lines, goalies,
 * «Ohne Linie»), coach block. Coaches (of any team) and admins respond on behalf of everyone (ANM-11,
 * RR-03, E-69). The API only delivers comments to those permitted (ANM-07). A practice with a pre-training shows who
 * is at the pre-training: a count and a mark per person who is «dabei» (ANM-17).
 */
@Component({
  selector: 'app-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, NgTemplateOutlet, Warnings, Scoreboard, Avatar],
  template: `
    <section class="card overview" data-testid="overview" aria-labelledby="overview-title">
      <h2 id="overview-title" class="section-title">{{ t.title }}</h2>
      <div class="total board" data-testid="overview-total">
        <span class="counter-name">{{ t.total }}</span>
        <p class="scoreboard numbers">
          <app-scoreboard [counts]="data().total" />
        </p>
      </div>
      @if (data().preTrainingTotal; as c) {
        <ng-container
          [ngTemplateOutlet]="preCounter"
          [ngTemplateOutletContext]="{ $implicit: c, testId: 'overview-pre-training-total' }"
        />
      }

      @if (data().warnings; as w) {
        <!-- Only coaches and admins get warnings from the API (F-16) -->
        <app-warnings [warnings]="w" [withTeam]="data().teams.length > 1" testId="event-warnings" />
      }

      @if (message(); as m) {
        <p class="message-success" role="status">{{ m }}</p>
      }
      @if (error(); as m) {
        <p class="message-error" role="alert">{{ m }}</p>
      }

      @for (block of data().teams; track block.team.id) {
        <section
          class="team"
          [attr.data-testid]="'overview-team-' + block.team.id"
          [attr.aria-labelledby]="'overview-team-title-' + block.team.id"
        >
          <div class="team-header">
            <h3 [id]="'overview-team-title-' + block.team.id">
              {{ block.team.name }}
              @if (block.optional) {
                <!-- Invited without obligation: only those who responded are counted (TER-16) -->
                <span class="chip" data-kind="optional" data-testid="overview-team-optional">{{
                  texts.participation.teamChip
                }}</span>
              }
            </h3>
            <p
              class="counter"
              [attr.data-testid]="'overview-team-' + block.team.id + '-counter'"
            >
              <span data-counter="attending">{{ t.attending(block.counts.attending) }}</span>
              <span class="separator"> · </span>
              <span data-counter="declined">{{ t.declined(block.counts.declined) }}</span>
              <span class="separator"> · </span>
              <span data-counter="maybe">{{ t.maybe(block.counts.maybe) }}</span>
              <span class="separator"> · </span>
              <span data-counter="pending">{{ t.pending(block.counts.pending) }}</span>
            </p>
            @if (data().teams.length > 1 && block.preTrainingCounts; as c) {
              <ng-container
                [ngTemplateOutlet]="preCounter"
                [ngTemplateOutletContext]="{
                  $implicit: c,
                  testId: 'overview-team-' + block.team.id + '-pre-training',
                }"
              />
            }
          </div>
          @for (g of block.groups; track g.groupId ?? 'no-line') {
            @let groupKey = g.groupId ? 'overview-group-' + g.groupId : 'overview-no-line-' + block.team.id;
            <section class="group" [attr.data-testid]="groupKey" [attr.aria-labelledby]="groupKey + '-title'">
              <h4 [id]="groupKey + '-title'">{{ g.name }}</h4>
              <ul class="people" [attr.aria-labelledby]="groupKey + '-title'">
                @for (e of g.entries; track e.person.id) {
                  <li
                    class="person"
                    [attr.data-testid]="'overview-person-' + e.person.id"
                    [attr.data-response]="e.response.status"
                  >
                    <ng-container
                      [ngTemplateOutlet]="personTpl"
                      [ngTemplateOutletContext]="{ $implicit: e, extra: null, mvp: mvps.is(e.person.id, block.team.id) }"
                    />
                    @if (canRespondForPlayer(block.team.id, e.person.id)) {
                      <button
                        type="button"
                        class="icon-button"
                        [attr.aria-label]="a.onBehalf(name(e.person))"
                        [disabled]="running()"
                        (click)="open(e)"
                      >
                        <app-icon name="pencil" [size]="18" />
                      </button>
                    }
                  </li>
                }
              </ul>
            </section>
          }
        </section>
      }

      @if (data().coaches.length > 0) {
        <section class="team coaches" data-testid="coach-block" aria-labelledby="overview-coaches-title">
          <h3 id="overview-coaches-title">{{ t.coaches }}</h3>
          <ul class="people" aria-labelledby="overview-coaches-title">
            @for (c of data().coaches; track c.person.id + c.team.id) {
              <li
                class="person"
                [attr.data-testid]="'overview-person-' + c.person.id"
                [attr.data-response]="c.response.status"
              >
                <ng-container
                  [ngTemplateOutlet]="personTpl"
                  [ngTemplateOutletContext]="{ $implicit: c, extra: t.coachOf(c.team.name) }"
                />
                @if (canRespondForCoach(c.person.id)) {
                  <button
                    type="button"
                    class="icon-button"
                    [attr.aria-label]="a.onBehalf(name(c.person))"
                    [disabled]="running()"
                    (click)="open(c)"
                  >
                    <app-icon name="pencil" [size]="18" />
                  </button>
                }
              </li>
            }
          </ul>
        </section>
      }

      <!-- Who is at the pre-training (ANM-17): the same four numbers, one line -->
      <ng-template #preCounter let-c let-testId="testId">
        <p class="counter pre-counter" [attr.data-testid]="testId">
          <span class="pre-counter-name">{{ p.counter }}</span>
          <span data-counter="attending">{{ t.attending(c.attending) }}</span>
          <span class="separator"> · </span>
          <span data-counter="declined">{{ t.declined(c.declined) }}</span>
          <span class="separator"> · </span>
          <span data-counter="maybe">{{ t.maybe(c.maybe) }}</span>
          <span class="separator"> · </span>
          <span data-counter="pending">{{ t.pending(c.pending) }}</span>
        </p>
      </ng-template>

      <ng-template #personTpl let-e let-extra="extra" let-mvp="mvp">
        <span class="symbol" [attr.data-kind]="key(e.response.status)" aria-hidden="true">
          <app-icon [name]="icon[status(e.response)]" [size]="16" />
        </span>
        @if (mascots.any()) {
          <!-- Her picture (ERR-81): her mascot (ERR-67), her photo or her initials; the drawings load when the page is idle -->
          @defer (on idle) {
            <app-achievement-avatar [person]="e.person" [size]="30" data-testid="overview-mascot" />
          }
        }
        <span class="person-text">
          <span class="person-name">
            {{ name(e.person) }}
            @if (extra) {
              <span class="secondary-text">{{ extra }}</span>
            }
            @if (mvp) {
              <!-- The MVP of the last match day of the team (ERR-44) -->
              <span class="chip" data-kind="mvp" data-testid="overview-mvp">{{ texts.achievements.mvp }}</span>
            }
          </span>
          <span class="status-text" [attr.data-kind]="key(e.response.status)">{{
            a.status[status(e.response)]
          }}</span>
          @if (e.response.lateCancellation) {
            <span class="chip" data-kind="late-cancellation">{{ a.lateCancellation }}</span>
          }
          @if (e.response.status === 'ATTENDING' && e.response.role; as role) {
            <!-- Player and coach in this practice: as which she comes (ANM-33) -->
            <span class="chip" data-testid="overview-role" [attr.data-role]="role">{{ a.asShort[role] }}</span>
          }
          @if (preChip(e.response); as kind) {
            <span
              class="chip"
              data-testid="overview-pre-training"
              [attr.data-kind]="'pre-' + kind.toLowerCase()"
              >{{ p.chip[kind] }}</span
            >
          }
          @if (e.response.travelsIndividually) {
            <span class="chip" data-kind="individual" data-testid="overview-individual">{{
              texts.individual.short
            }}</span>
          }
          @if (e.response.comment; as k) {
            <span class="secondary-text comment">«{{ k }}»</span>
          }
          @if (e.response.enteredBy; as from) {
            <span class="secondary-text">{{ a.enteredBy(name(from)) }}</span>
          }
        </span>
      </ng-template>
    </section>

    <dialog
      #dialog
      class="card dialog"
      aria-modal="true"
      aria-labelledby="on-behalf-title"
      aria-describedby="on-behalf-text"
      (close)="closed()"
    >
      @if (target(); as z) {
        <form class="form" (submit)="save($event)" novalidate>
          <h2 id="on-behalf-title">{{ a.onBehalf(name(z.person)) }}</h2>
          <p class="secondary-text" id="on-behalf-text">{{ a.onBehalfText(z.person.firstName) }}</p>
          <fieldset class="choice">
            <legend class="label">{{ a.response }}</legend>
            <!-- The same choices as the buttons: four for a practice with a pre-training (ANM-14, ANM-16) -->
            @for (c of choices(); track c.key) {
              <label class="checkbox">
                <input
                  type="radio"
                  name="on-behalf-status"
                  [value]="c.key"
                  [attr.data-testid]="'on-behalf-' + c.key"
                  [checked]="choice() === c.key"
                  (change)="pick(c.key)"
                />
                {{ label(c.key) }}
              </label>
            }
            @if (choiceError(); as m) {
              <p class="field-error" role="alert">{{ m }}</p>
            }
          </fieldset>
          <!-- Match days: «dabei» and travelling on her own, set together with the response (ANM-13) -->
          @if (travel() && attending()) {
            <label class="checkbox">
              <input
                type="checkbox"
                name="on-behalf-travel"
                data-testid="on-behalf-travel"
                [checked]="travelling()"
                (change)="travelling.set($any($event.target).checked)"
              />
              {{ texts.individual.checkboxFor(z.person.firstName) }}
            </label>
          }
          <div class="field">
            <label for="on-behalf-comment">{{
              reasonRequired() ? a.commentReasonRequired : a.commentOptional
            }}</label>
            <input
              name="on-behalf-comment"
              id="on-behalf-comment"
              type="text"
              maxlength="200"
              autocomplete="off"
              [value]="comment()"
              (input)="comment.set($any($event.target).value)"
              [attr.aria-invalid]="commentError() ? 'true' : null"
              [attr.aria-describedby]="commentError() ? 'on-behalf-comment-error' : null"
            />
            @if (commentError(); as m) {
              <p class="field-error" id="on-behalf-comment-error">{{ m }}</p>
            }
          </div>
          <div class="dialog-buttons">
            <button
              type="submit"
              class="button button-primary button-small"
              [disabled]="running()"
              [attr.aria-busy]="running() ? 'true' : null"
            >
              {{ a.save }}
            </button>
            <button
              type="button"
              class="button button-secondary button-small"
              [disabled]="running()"
              (click)="close()"
            >
              {{ a.cancel }}
            </button>
          </div>
        </form>
      }
    </dialog>
  `,
  styleUrls: ['./response.css', './overview.css'],
})
export class OverviewSection {
  protected readonly mvps = inject(MvpMarks);
  protected readonly mascots = inject(Mascots);

  constructor() {
    this.mvps.refresh();
    this.mascots.refresh();
  }
  private readonly changes = inject(ChangeDetectorRef);
  private readonly responses = inject(ResponseService);
  protected readonly t = TEXTS.overview;
  protected readonly texts = TEXTS;
  protected readonly a = TEXTS.response;
  protected readonly p = TEXTS.preTrainingResponse;
  protected readonly icon = RESPONSE_ICON;
  protected readonly key = responseKey;
  /** Three choices, or four for a practice with a pre-training (ANM-14). */
  protected readonly choices = computed(() => onBehalfChoices(!!this.data().preTrainingTotal));

  readonly eventId = input.required<string>();
  readonly data = input.required<OverviewData>();
  /** Teams in which the logged-in person is coach (RR-06). */
  readonly coachIn = input<string[]>([]);
  /** Admin or coach of any team: responds on behalf of everyone (RR-03, E-69). */
  readonly allTeams = input(false);
  readonly meId = input<string | null>(null);
  /** Responding possible (event planned and not past). */
  readonly responsesOpen = input(true);
  /** Match day: «reist individuell an» can be set with «dabei» (ANM-13). */
  readonly travel = input(false);
  /** The event variant requires a reason with «nicht dabei» (VAR-12, ANM-05). */
  readonly reasonRequired = input(false);
  protected readonly travelling = signal(false);

  readonly changed = output<void>();

  protected readonly target = signal<Target | null>(null);
  /** `null`: nothing chosen yet, «Speichern» waits (a practice with a pre-training has no default). */
  protected readonly choice = signal<ChoiceKey | null>(null);
  protected readonly choiceError = signal<string | null>(null);
  protected readonly comment = signal('');
  protected readonly commentError = signal<string | null>(null);
  protected readonly running = signal(false);
  protected readonly message = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  private readonly coachTeams = computed(() => new Set(this.coachIn()));

  protected name(p: PersonSummary): string {
    return `${p.firstName} ${p.lastName}`;
  }

  /** «vielleicht» at a practice with a pre-training names both (E-191). */
  protected label(key: ChoiceKey): string {
    return key === 'maybe' && this.data().preTrainingTotal ? this.a.maybeBoth : this.a.onBehalfChoice[key];
  }

  protected status(a: EventResponse): ResponseStatus {
    return a.status;
  }

  /**
   * The mark of a person who is «dabei» at a practice with a pre-training (ANM-17), or «vielleicht» at the practice
   * and not at the pre-training (E-191); nothing for everyone else.
   */
  protected preChip(r: EventResponse): 'ATTENDING' | 'DECLINED' | 'MAYBE' | 'PENDING' | null {
    if (!r.preTraining) return null;
    if (r.status === 'MAYBE') return r.preTraining === 'DECLINED' ? 'DECLINED' : null;
    if (r.status !== 'ATTENDING') return null;
    return r.preTraining === 'PENDING' ? 'PENDING' : r.preTraining;
  }

  /** Coaches and admins for everyone; not for themselves (ANM-11, RR-03, E-69). */
  protected canRespondForPlayer(teamId: string, personId: string): boolean {
    return (
      this.responsesOpen() &&
      personId !== this.meId() &&
      (this.allTeams() || this.coachTeams().has(teamId))
    );
  }

  /** Coaches and admins also enter responses of other coaches (E-69). */
  protected canRespondForCoach(personId: string): boolean {
    return this.responsesOpen() && this.allTeams() && personId !== this.meId();
  }

  protected open(z: Target): void {
    this.target.set(z);
    // Without an answer «dabei» is the proposal; with a pre-training the coach says which of the two
    const pending = z.response.status === 'PENDING' && z.response.preTraining === undefined;
    this.choice.set(pending ? 'attending' : chosenKey(z.response));
    this.choiceError.set(null);
    // The comment belongs to «vielleicht» and «nicht dabei»; «dabei» starts without the old reason
    this.comment.set(this.withComment(z.response) ? (z.response.comment ?? '') : '');
    this.travelling.set(!!z.response.travelsIndividually);
    this.commentError.set(null);
    this.message.set(null);
    this.error.set(null);
    showModal(this.dialog()?.nativeElement, this.changes);
  }

  /** The chosen answer is «dabei» (with or without the pre-training), not «vielleicht» at the pre-training. */
  protected readonly attending = computed(
    () => this.choices().find((c) => c.key === this.choice())?.kind === 'attending',
  );

  /** «vielleicht» and «nicht dabei» have a comment, «vielleicht» at the pre-training too (E-191). */
  private withComment(r: EventResponse): boolean {
    return r.status === 'MAYBE' || r.status === 'DECLINED' || r.preTraining === 'MAYBE';
  }

  /** Changing to «dabei» drops the reason taken over from the old answer: it is no reason any more. */
  protected pick(key: ChoiceKey): void {
    this.choice.set(key);
    this.choiceError.set(null);
    const z = this.target();
    const previous = z && this.withComment(z.response) ? (z.response.comment ?? '') : '';
    if (this.attending() && previous && this.comment().trim() === previous.trim()) {
      this.comment.set('');
    }
  }

  protected close(): void {
    this.dialog()?.nativeElement.close();
  }

  protected closed(): void {
    this.target.set(null);
  }

  protected async save(domEvent: Event): Promise<void> {
    domEvent.preventDefault();
    const z = this.target();
    const choice = this.choices().find((c) => c.key === this.choice());
    if (!z || this.running()) return;
    if (!choice) {
      this.choiceError.set(this.a.choiceRequired);
      return;
    }
    const comment = this.comment().trim();
    // «vielleicht» always, «nicht dabei» when the variant requires a reason (ANM-04, VAR-12, E-191)
    const missing =
      choice.kind === 'maybe'
        ? this.a.commentRequired
        : choice.status === 'DECLINED' && this.reasonRequired()
          ? this.a.reasonRequired
          : null;
    if (missing && !comment) {
      this.commentError.set(missing);
      document.getElementById('on-behalf-comment')?.focus();
      return;
    }
    this.running.set(true);
    this.commentError.set(null);
    try {
      // «Reist individuell an» goes with «dabei» on a match day (ANM-13)
      const travel =
        this.travel() && choice.kind === 'attending' ? { travelsIndividually: this.travelling() } : {};
      await this.responses.set(
        this.eventId(),
        { ...choiceInput(choice), comment: comment || null, ...travel },
        z.person.id,
      );
      this.close();
      this.message.set(
        this.a.onBehalfSaved(this.name(z.person), this.label(choice.key)),
      );
      this.changed.emit();
    } catch (e) {
      const fields = fieldErrorsOf(e);
      if (fields['comment']) {
        this.commentError.set(fields['comment']);
      } else {
        this.close();
        this.error.set(errorText(e));
      }
    } finally {
      this.running.set(false);
    }
  }
}
