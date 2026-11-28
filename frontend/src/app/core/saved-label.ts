import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { TEXTS } from './texts';

/** How long a save button reads «Gespeichert» (E-175). */
export const SAVED_FLASH_MS = 2000;

/** «Gespeichert» for a moment after saving: `show()` after the save succeeded, `shown` for the label. */
export class SavedFlash {
  readonly shown = signal(false);
  private timer: ReturnType<typeof setTimeout> | undefined;

  show(ms = SAVED_FLASH_MS): void {
    clearTimeout(this.timer);
    this.shown.set(true);
    this.timer = setTimeout(() => this.shown.set(false), ms);
  }
}

/**
 * Content of a save button that reads «Gespeichert» for a moment after saving (E-175), since E-99 hides the
 * success message. Both words share one place, so the button keeps its size and nothing moves. The button's
 * name stays its label (the shown «Gespeichert» is hidden from screen readers); they hear the hidden
 * `role="status"` message of the page as before.
 */
@Component({
  selector: 'app-saved-label',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="label" [class.away]="saved()">{{ label() }}</span
    ><span class="saved" [class.away]="!saved()" aria-hidden="true">{{
      texts.common.saved
    }}</span>`,
  styles: `
    :host {
      display: inline-grid;
    }
    span {
      grid-area: 1 / 1;
      text-align: center;
      transition: opacity var(--duration-enter, 150ms) ease-out;
    }
    .away {
      opacity: 0;
    }
  `,
})
export class SavedLabel {
  protected readonly texts = TEXTS;
  readonly label = input.required<string>();
  readonly saved = input(false);
}
