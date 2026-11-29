import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { EventResponse, ResponseInput, ResponseStatus } from '../api/types';
import { fieldErrorsOf, errorText } from '../core/error-text';
import { Icon } from '../core/icon';
import { TEXTS } from '../core/texts';
import { ResponseService } from './response';
import { showModal } from '../core/dialog';
import {
  ChoiceKey,
  MaybeKey,
  ResponseChoice,
  choiceInput,
  chosenKey,
  declineNotifies,
  isMaybe,
  lateCancellationAhead,
  maybeChoices,
  preTrainingOpen,
  responseChoices,
} from './response-choice';
import { AuthService } from '../core/auth.service';

/**
 * Response buttons of the logged-in person (`my-response`): «dabei» and «nicht dabei» with one tap
 * (ANM-08), «nicht dabei» then offers an optional reason (ANM-05), «vielleicht» requires a
 * comment (ANM-04). If the event variant requires a reason (VAR-12), «nicht dabei» asks for it first
 * and is only saved with one. Disabled for cancelled or past events, with an explanation (TER-06).
 * A practice with a pre-training offers four buttons in a square, as wide as the counts above them: «Mit
 * Vortraining» and «Haupttraining» are both «dabei», with and without the pre-training (ANM-14). There «Vielleicht»
 * asks in its dialog what it stands for: both, only the pre-training or only the practice (E-191).
 */
@Component({
  selector: 'app-my-response',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <div
      class="response"
      role="group"
      data-testid="my-response"
      [attr.aria-label]="name()"
      [attr.data-response]="current().status"
    >
      <!-- Three in a row, or four in a square for a practice with a pre-training (ANM-14) -->
      <div class="buttons" [attr.data-layout]="choices().length === 4 ? 'square' : null">
        @for (c of choices(); track c.key) {
          <button
            type="button"
            class="response-button"
            [attr.data-kind]="c.kind"
            [attr.data-testid]="'response-' + c.key"
            [attr.data-open]="undecided() && c.status === 'ATTENDING' ? 'true' : null"
            [attr.aria-pressed]="pressed(c.key) ? 'true' : 'false'"
            [attr.aria-busy]="running() === c.key ? 'true' : null"
            [attr.aria-describedby]="locked() ? id('lock') : null"
            [disabled]="!!locked() || running() !== null"
            (click)="choose(c)"
          >
            <app-icon [name]="c.icon" [size]="16" />
            {{ texts.choice[c.key] }}
          </button>
        }
      </div>
      @if (locked(); as text) {
        <p class="secondary-text" [id]="id('lock')">{{ text }}</p>
      } @else if (undecided()) {
        <!-- «dabei» from before the pre-training existed: ask which of the two (ANM-14) -->
        <p class="secondary-text" data-testid="pre-training-open">{{ texts.preTrainingOpen }}</p>
      } @else if (scopeNote(); as note) {
        <!-- «vielleicht» only for one of the two (E-191) -->
        <p class="secondary-text" data-testid="maybe-scope-note">{{ note }}</p>
      } @else if (lateAhead()) {
        <p class="secondary-text" data-testid="late-cancellation-ahead">{{ texts.lateCancellationAhead }}</p>
      }
      <!-- Match days: «dabei» and travelling on one's own, so that no seat is planned (ANM-13) -->
      @if (travel() && current().status === 'ATTENDING' && !locked()) {
        <label class="travel">
          <input
            name="travels-individually"
            type="checkbox"
            data-testid="travels-individually"
            [checked]="!!current().travelsIndividually"
            [disabled]="running() !== null"
            (change)="setTravel($any($event.target).checked)"
          />
          {{ travelTexts.checkbox }}
        </label>
      }
      @if (details()) {
        @if (current().comment; as k) {
          <p class="secondary-text comment">{{ texts.yourComment(k) }}</p>
        }
        @if (current().enteredBy; as from) {
          <p class="secondary-text">{{ texts.enteredBy(from.firstName + ' ' + from.lastName) }}</p>
        }
        @if (current().lateCancellation) {
          <p><span class="chip" data-kind="late-cancellation">{{ texts.lateCancellation }}</span></p>
        }
      }
      @if (message(); as m) {
        <p class="secondary-text feedback" role="status">{{ m }}</p>
      }
      @if (error(); as m) {
        <p class="message-error" role="alert">{{ m }}</p>
      }
    </div>

    <dialog
      #maybeDialog
      class="card dialog"
      aria-modal="true"
      [attr.aria-labelledby]="id('maybe-title')"
      [attr.aria-describedby]="id('maybe-text')"
      (close)="onDialogClose()"
    >
      <form class="form" (submit)="saveMaybe($event)" novalidate>
        <h2 [id]="id('maybe-title')">{{ texts.maybeTitle }}</h2>
        <p class="secondary-text" [id]="id('maybe-text')">{{ texts.maybeText }}</p>
        @if (hasPreTraining()) {
          <!-- A practice with a pre-training: what «vielleicht» stands for (E-191) -->
          <fieldset class="maybe-scope" data-testid="maybe-scope">
            <legend class="label">{{ texts.maybeScope }}</legend>
            @for (c of maybeOptions; track c.key) {
              <label class="scope-option">
                <input
                  type="radio"
                  [name]="id('maybe-scope')"
                  [value]="c.key"
                  [attr.data-testid]="'maybe-scope-' + c.key"
                  [checked]="maybeScope() === c.key"
                  (change)="maybeScope.set(scopeKey(c))"
                />
                <span>
                  {{ texts.maybeScopeChoice[scopeKey(c)] }}
                  @if (texts.maybeScopeHint[scopeKey(c)]; as hint) {
                    <span class="secondary-text scope-hint">{{ hint }}</span>
                  }
                </span>
              </label>
            }
          </fieldset>
        }
        <div class="field">
          <label [for]="id('comment')">{{ texts.comment }}</label>
          <input
            [name]="id('comment')"
            #commentField
            type="text"
            maxlength="200"
            autocomplete="off"
            [id]="id('comment')"
            [value]="comment()"
            (input)="comment.set($any($event.target).value)"
            [attr.aria-invalid]="commentError() ? 'true' : null"
            [attr.aria-describedby]="commentError() ? id('comment-error') : null"
          />
          @if (commentError(); as m) {
            <p class="field-error" [id]="id('comment-error')">{{ m }}</p>
          }
        </div>
        <div class="dialog-buttons">
          <button
            type="submit"
            class="button button-primary button-small"
            [disabled]="running() !== null"
            [attr.aria-busy]="running() === 'maybe' ? 'true' : null"
          >
            {{ texts.save }}
          </button>
          <button
            type="button"
            class="button button-secondary button-small"
            [disabled]="running() !== null"
            (click)="close(maybeDialog)"
          >
            {{ texts.cancel }}
          </button>
        </div>
      </form>
    </dialog>

    <dialog
      #reasonDialog
      class="card dialog"
      aria-modal="true"
      [attr.aria-labelledby]="id('reason-title')"
      [attr.aria-describedby]="id('reason-text')"
      (close)="onDialogClose()"
    >
      <form class="form" (submit)="saveReason($event)" novalidate>
        <h2 [id]="id('reason-title')">{{ texts.declinedTitle }}</h2>
        <p class="secondary-text" [id]="id('reason-text')">
          {{
            reasonRequired()
              ? texts.declinedTextRequired
              : reasonFirst()
                ? texts.declinedTextNotify
                : texts.declinedText
          }}
        </p>
        <div class="field">
          <label [for]="id('reason')">{{
            reasonRequired() ? texts.reasonRequiredLabel : texts.reason
          }}</label>
          <input
            [name]="id('reason')"
            #reasonField
            type="text"
            maxlength="200"
            autocomplete="off"
            [id]="id('reason')"
            [value]="comment()"
            (input)="comment.set($any($event.target).value)"
            [attr.aria-invalid]="commentError() ? 'true' : null"
            [attr.aria-describedby]="commentError() ? id('reason-error') : null"
          />
          @if (commentError(); as m) {
            <p class="field-error" [id]="id('reason-error')">{{ m }}</p>
          }
        </div>
        <div class="dialog-buttons">
          <button
            type="submit"
            class="button button-primary button-small"
            [disabled]="running() !== null"
            [attr.aria-busy]="running() === 'declined' ? 'true' : null"
          >
            {{ reasonRequired() || reasonFirst() ? texts.declineWithReason : texts.saveReason }}
          </button>
          <button
            type="button"
            class="button button-secondary button-small"
            [disabled]="running() !== null"
            (click)="reasonFirst() && !reasonRequired() ? skipReason() : close(reasonDialog)"
          >
            {{ reasonRequired() ? texts.cancel : texts.skip }}
          </button>
        </div>
      </form>
    </dialog>
  `,
  styleUrl: './response.css',
})
export class MyResponse {
  private readonly changes = inject(ChangeDetectorRef);
  private readonly responses = inject(ResponseService);
  protected readonly texts = TEXTS.response;

  readonly eventId = input.required<string>();
  readonly response = input.required<EventResponse>();
  /** Name of the group, e.g. «Meine Antwort für Training Di 17.11. 18:30». */
  readonly name = input<string>(TEXTS.response.myResponse);
  /** Explanation why responding is not possible (cancelled, past). If set: buttons disabled. */
  readonly locked = input<string | null>(null);
  /** Show own comment, «eingetragen von» and «kurzfristig» (detail of an event). */
  readonly details = input(false);
  /** Match day: offer «Ich reise individuell an» with «dabei» (ANM-13). */
  readonly travel = input(false);
  /** The event variant requires a reason with «nicht dabei» (VAR-12, ANM-05). */
  readonly reasonRequired = input(false);
  /** Response deadline of the event: «nicht dabei» from «dabei» after it notifies the coaches (BEN-02). */
  readonly deadline = input<string | null>(null);
  /** Called up in a published call-up: «nicht dabei» notifies the coaches (BEN-04). */
  readonly calledUp = input(false);
  protected readonly travelTexts = TEXTS.individual;
  private readonly auth = inject(AuthService);

  /** After every save, so that the page reloads counters and overview. */
  readonly changed = output<EventResponse>();

  protected readonly current = linkedSignal(() => this.response());
  /** A practice with a pre-training sends `preTraining` with every response; then four choices (ANM-14). */
  protected readonly choices = computed(() => responseChoices(this.current().preTraining !== undefined));
  protected readonly chosen = computed(() => chosenKey(this.current()));
  protected readonly hasPreTraining = computed(() => this.current().preTraining !== undefined);
  /** The three meanings of «vielleicht» at a practice with a pre-training (E-191). */
  protected readonly maybeOptions = maybeChoices();
  protected readonly maybeScope = signal<MaybeKey>('maybe');
  /** Under the buttons: «vielleicht» is only for the pre-training or only for the practice (E-191). */
  protected readonly scopeNote = computed(() => {
    const key = this.chosen();
    return isMaybe(key) ? this.texts.maybeScopeNote[key] : null;
  });
  protected readonly undecided = computed(() => preTrainingOpen(this.current()));
  /** «nicht dabei» would notify the coaches: ask for the reason first, so that it is in the notification (E-156). */
  protected readonly reasonFirst = computed(() =>
    declineNotifies(this.current().status, this.auth.me()?.now, this.deadline(), this.calledUp()),
  );
  /** «dabei» after the deadline: a change now is a late cancellation (ANM-10, E-180). */
  protected readonly lateAhead = computed(() =>
    lateCancellationAhead(this.current().status, this.auth.me()?.now, this.deadline()),
  );
  protected readonly running = signal<ChoiceKey | null>(null);
  protected readonly message = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly comment = signal('');
  protected readonly commentError = signal<string | null>(null);

  private readonly maybeDialog = viewChild<ElementRef<HTMLDialogElement>>('maybeDialog');
  private readonly reasonDialog = viewChild<ElementRef<HTMLDialogElement>>('reasonDialog');

  private readonly prefix = computed(() => `response-${this.eventId()}`);

  protected id(part: string): string {
    return `${this.prefix()}-${part}`;
  }

  /** «Vielleicht» stays pressed whatever it stands for (E-191). */
  protected pressed(key: ChoiceKey): boolean {
    const chosen = this.chosen();
    return key === 'maybe' ? isMaybe(chosen) : chosen === key;
  }

  protected scopeKey(choice: ResponseChoice): MaybeKey {
    return choice.key as MaybeKey;
  }

  protected async choose(choice: ResponseChoice): Promise<void> {
    if (this.locked() || this.running()) return;
    const previous = this.current();
    const w = choice.status;
    this.commentError.set(null);
    if (choice.kind === 'maybe') {
      const before = chosenKey(previous);
      this.comment.set(isMaybe(before) ? (previous.comment ?? '') : '');
      this.maybeScope.set(isMaybe(before) ? before : 'maybe');
      this.open(this.maybeDialog());
      return;
    }
    if (w === 'DECLINED' && (previous.status === 'DECLINED' || this.reasonRequired() || this.reasonFirst())) {
      // With a required reason nothing is saved before the reason is there (VAR-12); when the decline notifies
      // the coaches, the reason comes first too, so that it is in the notification (E-156)
      this.comment.set(previous.status === 'DECLINED' ? (previous.comment ?? '') : '');
      this.open(this.reasonDialog());
      return;
    }
    // One tap: save right away (ANM-08). For «nicht dabei» then offer the optional reason (ANM-05).
    if (await this.save(choiceInput(choice), false, false, choice.key)) {
      if (w === 'DECLINED') {
        this.comment.set('');
        this.open(this.reasonDialog());
      }
    }
  }

  protected async saveMaybe(domEvent: Event): Promise<void> {
    domEvent.preventDefault();
    const comment = this.comment().trim();
    if (!comment) {
      this.commentError.set(TEXTS.response.commentRequired);
      this.focus('comment');
      return;
    }
    // A practice with a pre-training: «vielleicht» at both, or at one of the two (E-191)
    const scope = this.hasPreTraining()
      ? choiceInput(this.maybeOptions.find((c) => c.key === this.maybeScope()) ?? this.maybeOptions[0])
      : { status: 'MAYBE' as const };
    if (await this.save({ ...scope, comment: comment }, false, false, 'maybe')) {
      this.maybeDialog()?.nativeElement.close();
    } else {
      this.focus('comment');
    }
  }

  protected async saveReason(domEvent: Event): Promise<void> {
    domEvent.preventDefault();
    const comment = this.comment().trim();
    if (this.reasonRequired() && !comment) {
      this.commentError.set(TEXTS.response.reasonRequired);
      this.focus('reason');
      return;
    }
    // With a required reason, or one asked first, the response itself is saved here: «Antwort gespeichert» instead
    // of «Grund gespeichert»
    const reasonOnly =
      (!this.reasonRequired() && !this.reasonFirst()) || this.current().status === 'DECLINED';
    if (await this.save({ status: 'DECLINED', comment: comment || null }, reasonOnly)) {
      this.reasonDialog()?.nativeElement.close();
    } else {
      this.focus('reason');
    }
  }

  protected close(dialog: HTMLDialogElement): void {
    dialog.close();
  }

  /** «Überspringen» when the reason was asked first: decline without a reason (E-156). */
  protected async skipReason(): Promise<void> {
    if (await this.save({ status: 'DECLINED', comment: null })) {
      this.reasonDialog()?.nativeElement.close();
    }
  }

  /** «Ich reise individuell an»: saved with the response «dabei» (ANM-13). */
  protected async setTravel(on: boolean): Promise<void> {
    if (this.locked() || this.running()) return;
    const saved = await this.save({ status: 'ATTENDING', travelsIndividually: on }, false, true, 'attending');
    if (saved) {
      this.message.set(on ? TEXTS.individual.savedSelf : TEXTS.individual.removedSelf);
    }
  }

  protected onDialogClose(): void {
    this.commentError.set(null);
  }

  private open(dialog: ElementRef<HTMLDialogElement> | undefined): void {
    showModal(dialog?.nativeElement, this.changes);
  }

  private focus(part: string): void {
    queueMicrotask(() => document.getElementById(this.id(part))?.focus());
  }

  /** «dabei, mit Vortraining», «vielleicht beim Vortraining, …» or the status (ANM-14, E-191). */
  private savedText(response: EventResponse): string {
    const key = chosenKey(response);
    if (response.preTraining === undefined || key === null) {
      return TEXTS.response.status[response.status as ResponseStatus];
    }
    return key === 'maybe' ? TEXTS.response.maybeBoth : TEXTS.response.onBehalfChoice[key];
  }

  /** Saves and reports the result. Errors on the comment appear at the field (ANM-04). */
  private async save(
    input: ResponseInput,
    reasonOnly = false,
    quiet = false,
    key: ChoiceKey = input.status === 'MAYBE' ? 'maybe' : 'declined',
  ): Promise<boolean> {
    this.running.set(key);
    this.message.set(null);
    this.error.set(null);
    this.commentError.set(null);
    try {
      const updated = await this.responses.set(this.eventId(), input);
      this.current.set(updated);
      if (!quiet) {
        this.message.set(
          reasonOnly ? TEXTS.response.reasonSaved : TEXTS.response.saved(this.savedText(updated)),
        );
      }
      this.changed.emit(updated);
      return true;
    } catch (e) {
      const fields = fieldErrorsOf(e);
      if (fields['comment']) {
        this.commentError.set(fields['comment']);
      } else {
        // Close the dialog so that the message is visible (e.g. event cancelled in the meantime, 409).
        this.error.set(errorText(e));
        this.maybeDialog()?.nativeElement.close();
        this.reasonDialog()?.nativeElement.close();
      }
      return false;
    } finally {
      this.running.set(null);
    }
  }
}
