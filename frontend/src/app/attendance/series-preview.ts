import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { components } from '../api/schema';
import { date } from '../core/format';
import { Icon } from '../core/icon';
import { TEXTS } from '../core/texts';

export type SeriesPreview = components['schemas']['SeriesPreview'];

/** A series exception as the API takes it (TER-07). */
export interface Holidays {
  startDate: string;
  endDate: string;
  reason: string;
}

/** What holidays would take away, for the question before they are saved (TER-07, E-167). */
export function holidaysText(h: Holidays, p: SeriesPreview): string {
  return TEXTS.seriesCard.holidaysText(h.reason, date(h.startDate), date(h.endDate), p.removed, p.cancelled);
}

/** The fields of a series exception (TER-07) as both forms have them: series page and series card (E-183). */
export type ExceptionField = 'from' | 'until' | 'reason';

/** Errors at the fields of a series exception; empty when it can be sent. Same words in both forms (E-183). */
export function exceptionErrors(e: Record<ExceptionField, string>): Partial<Record<ExceptionField, string>> {
  const f: Partial<Record<ExceptionField, string>> = {};
  if (!e.from) f.from = TEXTS.eventForm.required('ein Datum');
  if (!e.until) f.until = TEXTS.eventForm.required('ein Datum');
  else if (e.from && e.until < e.from) f.until = TEXTS.series.untilBeforeFrom;
  if (!e.reason.trim()) f.reason = TEXTS.eventForm.reasonRequired;
  return f;
}

/** The preview changes at least one upcoming event. */
export function changesSomething(p: SeriesPreview | null): boolean {
  return !!p && p.adjusted + p.created + p.removed + p.cancelled > 0;
}

/** What a change of a series does to the upcoming events, line by line (TER-19). */
export function previewLines(p: SeriesPreview): { text: string; warn: boolean }[] {
  const c = TEXTS.seriesCard.preview;
  if (!changesSomething(p)) return [{ text: c.nothing, warn: false }];
  const lines = [{ text: c.from(p.from ? date(p.from) : ''), warn: false }];
  if (p.adjusted) lines.push({ text: c.adjusted(p.adjusted), warn: false });
  if (p.created) lines.push({ text: c.created(p.created), warn: false });
  if (p.removed) lines.push({ text: c.removed(p.removed), warn: false });
  if (p.cancelled) lines.push({ text: c.cancelled(p.cancelled), warn: true });
  if (p.keptAsTheyAre) lines.push({ text: c.kept(p.keptAsTheyAre), warn: false });
  return lines;
}

/**
 * The box with the preview of a change of a series (TER-19), the same on the series card of «Termine überarbeiten»
 * and in «Serie bearbeiten» (E-165).
 */
@Component({
  selector: 'app-series-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <div class="preview" [attr.data-state]="preview().cancelled > 0 ? 'warn' : 'ok'" data-testid="series-preview" aria-live="polite">
      @for (line of lines(); track $index) {
        <p [class.warn]="line.warn">
          @if (line.warn) {
            <app-icon name="triangle-alert" [size]="16" />
          }
          {{ line.text }}
        </p>
      }
    </div>
  `,
  styles: `
    .preview {
      display: grid;
      gap: 4px;
      padding: 10px 12px;
      border-radius: var(--radius-icon);
      border: 1.5px solid var(--primary);
      background: var(--primary-soft);
    }
    .preview[data-state='warn'] {
      border-color: var(--coral);
      background: var(--coral-soft);
    }
    p {
      margin: 0;
    }
    .warn {
      display: flex;
      gap: 6px;
      align-items: flex-start;
      font-weight: 700;
    }
  `,
})
export class SeriesPreviewBox {
  readonly preview = input.required<SeriesPreview>();
  protected readonly lines = computed(() => previewLines(this.preview()));
}
