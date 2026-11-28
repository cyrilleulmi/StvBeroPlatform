import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TEXTS } from './texts';

/**
 * «Loading failed» of a page or a part of it, with «Nochmals versuchen» that loads it again (E-172).
 * The message stays the `role="alert"` it always was; offline it is `TEXTS.common.offline` (see `errorText`).
 * Without permission a retry cannot help, so the button is missing.
 */
@Component({
  selector: 'app-load-error',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="load-error">
      <p class="message-error" role="alert">{{ message() }}</p>
      @if (canRetry()) {
        <button
          type="button"
          class="button button-secondary button-small"
          data-testid="load-retry"
          (click)="retry.emit()"
        >
          {{ texts.common.retry }}
        </button>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .load-error {
      display: grid;
      justify-items: start;
      gap: 8px;
    }
    .load-error .message-error {
      justify-self: stretch;
    }
  `,
})
export class LoadError {
  protected readonly texts = TEXTS;
  readonly message = input.required<string>();
  /** `false` where loading again cannot change anything (e.g. a page that does not exist). */
  readonly retryable = input(true);
  readonly retry = output<void>();

  protected readonly canRetry = computed(
    () => this.retryable() && this.message() !== TEXTS.common.noPermission,
  );
}
