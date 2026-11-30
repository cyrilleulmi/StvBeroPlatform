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
import type { EventResponse, ResponseInput, ResponseStatus, TeamRole } from '../api/types';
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
  templateUrl: './my-response.html',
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
  /** Player and coach in this practice: «dabei» asks as which (ANM-33, E-199). */
  readonly chooseRole = input(false);
  protected readonly travelTexts = TEXTS.individual;
  private readonly auth = inject(AuthService);

  /** After every save, so that the page reloads counters and overview. */
  readonly changed = output<EventResponse>();
  /**
   * The answer is complete (E-202): a response is saved and none of the dialogs is open any more, so the reason
   * asked after «Nicht dabei» is given or skipped. The start page takes the card away with it.
   */
  readonly settled = output<EventResponse>();
  /** A response was saved since the last {@link settled}. */
  private unsettled = false;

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
  protected readonly roles: TeamRole[] = ['PLAYER', 'COACH'];
  protected readonly roleIcon: Record<string, string> = { PLAYER: 'user', COACH: 'clipboard-list' };
  /** «Du bist als Coach dabei.» under the buttons (ANM-33). */
  protected readonly roleNote = computed(() => {
    const role = this.current().role;
    return this.chooseRole() && this.current().status === 'ATTENDING' && role ? this.texts.roleNote[role] : null;
  });
  /** The «dabei» button that opened the dialog of the role. */
  private pendingRole: ResponseChoice | null = null;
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
  private readonly roleDialog = viewChild<ElementRef<HTMLDialogElement>>('roleDialog');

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
    if (w === 'ATTENDING' && this.chooseRole()) {
      // Player and coach: «dabei» as which, every time, also on the button already pressed (ANM-33)
      this.pendingRole = choice;
      this.open(this.roleDialog());
      return;
    }
    // One tap: save right away (ANM-08). For «nicht dabei» then offer the optional reason (ANM-05).
    if (await this.save(choiceInput(choice), false, false, choice.key)) {
      if (w === 'DECLINED') {
        this.comment.set('');
        this.open(this.reasonDialog());
      }
    }
    this.settle();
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

  /** A tap on the role saves «dabei» with it and closes the dialog, without a further confirmation (E-199). */
  protected async saveRole(role: TeamRole): Promise<void> {
    const choice = this.pendingRole;
    if (!choice) return;
    this.roleDialog()?.nativeElement.close();
    await this.save({ ...choiceInput(choice), role }, false, false, choice.key);
    this.settle();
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
    this.settle();
  }

  /** Says once that the answer is complete: after a save, as soon as no dialog is open and nothing went wrong. */
  private settle(): void {
    if (!this.unsettled || this.error()) return;
    const dialogs = [this.maybeDialog(), this.reasonDialog(), this.roleDialog()];
    if (dialogs.some((d) => d?.nativeElement.open)) return;
    this.unsettled = false;
    this.settled.emit(this.current());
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
    const role = response.status === 'ATTENDING' && response.role ? ` ${this.texts.asShort[response.role]}` : '';
    if (response.preTraining === undefined || key === null) {
      return TEXTS.response.status[response.status as ResponseStatus] + role;
    }
    return (key === 'maybe' ? TEXTS.response.maybeBoth : TEXTS.response.onBehalfChoice[key]) + role;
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
      this.unsettled = true;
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
