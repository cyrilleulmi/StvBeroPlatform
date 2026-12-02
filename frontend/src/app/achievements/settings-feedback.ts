import { ChangeDetectionStrategy, Component, computed, Injectable, inject, input, signal } from '@angular/core';
import { Glyph } from './parts';
import { AchievementsStore } from './store';
import { TEXTS } from './texts';

const STORE = 'stv-achievements-feedback';
const GENERAL = '*';

/** What was written about the achievements in this browser. Test mode only; nothing reaches the backend. */
@Injectable({ providedIn: 'root' })
export class FeedbackNotes {
  readonly comments = signal<Record<string, string>>(read());

  /** An empty comment is none. */
  write(id: string, text: string): void {
    this.comments.update((comments) => {
      const next = { ...comments, [id]: text };
      if (!text.trim()) delete next[id];
      return next;
    });
    try {
      localStorage.setItem(STORE, JSON.stringify(this.comments()));
    } catch {
      // Without storage the comments last until the page is loaded again
    }
  }
}

function read(): Record<string, string> {
  try {
    return (JSON.parse(localStorage.getItem(STORE) ?? 'null') as Record<string, string> | null) ?? {};
  } catch {
    return {};
  }
}

/**
 * The way to say what should be different about an achievement while the names and rules are still being
 * workshopped: a comment per achievement and one text to copy and hand back. It shows in test mode only and is
 * not part of what coaches and admins set.
 */
/** What the comment on the banner of one opponent is kept under, before the name of the opponent. */
const OPPONENT = 'BEATEN:';

@Component({
  selector: 'app-achievement-feedback',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Glyph],
  template: `
    @if (summary()) {
      <section class="card" aria-labelledby="feedback-title">
        <h2 id="feedback-title">{{ t.feedback }}</h2>
        <p class="secondary-text">{{ t.feedbackHint }}</p>
        <label class="comment" [class.filled]="notes.comments()[general]">
          <span><app-achievement-glyph name="message-circle" [size]="16" /> {{ t.general }}</span>
          <textarea rows="3" data-testid="feedback-general" [value]="notes.comments()[general] ?? ''" (input)="write(general, $event)"></textarea>
        </label>
        <textarea class="summary" readonly rows="8" [attr.aria-label]="t.summary" data-testid="feedback-summary">{{ text() }}</textarea>
        <button type="button" class="button button-primary" (click)="copy()">{{ copied() ? t.copied : t.copy }}</button>
      </section>
    } @else {
      <label class="comment" [class.filled]="notes.comments()[id()]">
        <span><app-achievement-glyph name="message-circle" [size]="16" /> {{ t.comment }}</span>
        <textarea
          rows="2"
          [placeholder]="t.commentPlaceholder"
          [attr.data-testid]="'feedback-' + id()"
          [value]="notes.comments()[id()] ?? ''"
          (input)="write(id(), $event)"
        ></textarea>
      </label>
    }
  `,
  styles: `
    :host,
    .card {
      display: grid;
      gap: 8px;
    }
    h2,
    p {
      margin: 0;
    }
    .comment {
      display: grid;
      gap: 4px;
    }
    .comment > span {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font: 600 13px/1.3 var(--font);
      color: var(--muted);
    }
    .comment.filled > span {
      color: var(--primary);
    }
    textarea {
      box-sizing: border-box;
      width: 100%;
      min-height: 44px;
      padding: 8px 10px;
      border: 1.5px solid var(--control-border);
      border-radius: var(--radius-control);
      background: var(--surface);
      color: var(--text);
      font: 15px/1.4 var(--font);
      resize: vertical;
    }
    .comment.filled textarea {
      border-color: var(--primary);
    }
    textarea.summary {
      font-size: 13px;
    }
    .button {
      justify-self: start;
    }
  `,
})
export class Feedback {
  protected readonly notes = inject(FeedbackNotes);
  private readonly store = inject(AchievementsStore);
  protected readonly t = TEXTS.settings;
  protected readonly general = GENERAL;

  /** The achievement the comment is about. */
  readonly id = input<string>(GENERAL);
  /** The general comment and everything that was written, to copy. */
  readonly summary = input(false);
  protected readonly copied = signal(false);

  /** Every comment with the achievement it belongs to, in the order of the catalogue. */
  protected readonly text = computed(() => {
    const comments = this.notes.comments();
    const lines = this.store
      .catalogue()
      .filter((a) => comments[a.id])
      .flatMap((a) => [`- ${a.id} (${a.name}):`, ...quoted(comments[a.id])]);
    // The banners of single opponents on the overview (ERR-77) are kept as «BEATEN:<Gegner>»
    const opponents = Object.keys(comments)
      .filter((key) => key.startsWith(OPPONENT) && comments[key])
      .sort()
      .flatMap((key) => [`- BEATEN (${key.slice(OPPONENT.length)}):`, ...quoted(comments[key])]);
    return [...(comments[GENERAL] ? ['Allgemein:', ...quoted(comments[GENERAL]), ''] : []), ...lines, ...opponents].join('\n');
  });

  protected write(id: string, event: Event): void {
    this.notes.write(id, (event.target as HTMLTextAreaElement).value);
  }

  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.text());
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2500);
    } catch {
      // The text stands in the field above and can be marked by hand
    }
  }
}

function quoted(text: string): string[] {
  return text
    .trim()
    .split('\n')
    .map((line) => `  > ${line}`);
}
