import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { components } from '../api/schema';
import type { SeriesInput } from '../api/types';
import { AuthService } from '../core/auth.service';
import { ConfirmDialog } from '../core/confirm-dialog';
import { errorRule, errorText, fieldErrorsOf } from '../core/error-text';
import { date } from '../core/format';
import { Icon } from '../core/icon';
import { TEXTS } from '../core/texts';
import { eventDate, yearOf } from '../core/time';
import { PreTrainingFields } from './pre-training-fields';
import { NO_PRE_TRAINING, PreTrainingFollow, preTrainingErrors, seriesPreTraining, valuesOfSeries, type PreTrainingValues } from './pre-training-form';
import { Time24 } from '../core/time-field';
import { checkTimes } from './event-form-checks';
import { changesSomething, exceptionErrors, holidaysText, SeriesPreviewBox, type ExceptionField, type Holidays, type SeriesPreview as Preview } from './series-preview';

type Overview = components['schemas']['SeriesOverview'];
type Weekday = SeriesInput['weekday'];
type Panel = 'change' | 'holidays' | 'end' | null;
const WEEKDAYS: Weekday[] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

/**
 * One series on «Termine überarbeiten» (TER-18 to TER-21): its rule and upcoming events. Coaches change it after a
 * preview of what happens to the upcoming events (TER-19), enter holidays (TER-07) or end it after a question
 * (TER-20).
 */
@Component({
  selector: 'app-series-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon, ConfirmDialog, PreTrainingFields, Time24, SeriesPreviewBox],
  template: `
    @let s = overview().series;
    <article class="series" [attr.aria-labelledby]="'series-' + s.id + '-title'" [attr.data-testid]="'series-card-' + s.id">
      <div class="head">
        <div>
          <h3 [id]="'series-' + s.id + '-title'">{{ s.title }} · {{ day(s.weekday) }} {{ s.startTime }}–{{ s.endTime }}</h3>
          <p class="secondary-text">
            {{ s.location?.name ?? '' }}{{ s.location ? ' · ' : '' }}{{ texts.series.periodText(date(s.validFrom), s.validUntil ? date(s.validUntil) : null) }}
          </p>
          @if (s.eventsUntil && (!s.validUntil || s.eventsUntil < s.validUntil)) {
            <p class="secondary-text" data-testid="series-events-until">{{ texts.series.eventsUntil(date(s.eventsUntil)) }}</p>
          }
        </div>
        <span class="chip" [attr.data-kind]="overview().upcoming === 0 ? 'ended' : 'running'" data-testid="series-upcoming">
          {{ c.upcoming(overview().upcoming) }}{{ next() ? ' · ' + c.next(next()!) : '' }}
        </span>
      </div>
      @if (s.exceptions.length > 0) {
        <p class="secondary-text">{{ c.exceptions(exceptions()) }}</p>
      }
      @if (message(); as m) {
        <p class="message-success" role="status">{{ m }}</p>
      }
      @if (error(); as m) {
        <p class="message-error" role="alert">{{ m }}</p>
        @if (conflict()) {
          <button type="button" class="button button-secondary button-small" data-testid="series-conflict-reload" (click)="reloadCurrent()">
            {{ texts.eventForm.conflictReload }}
          </button>
        }
      }
      <div class="actions">
        @if (showView()) {
          <a class="button button-secondary button-small" [routerLink]="['/serien', s.id]">{{ c.view }}</a>
        }
        @if (overview().canEdit) {
          <button
            type="button"
            class="button button-secondary button-small"
            [attr.aria-expanded]="panel() === 'change'"
            [attr.data-testid]="'series-change-' + s.id"
            (click)="open('change')"
          >
            <app-icon name="pencil" [size]="16" /> {{ c.change }}
          </button>
          @if (overview().upcoming > 0) {
            <button
              type="button"
              class="button button-secondary button-small"
              [attr.aria-expanded]="panel() === 'holidays'"
              [attr.data-testid]="'series-holidays-' + s.id"
              (click)="open('holidays')"
            >
              {{ x.addException }}
            </button>
            <button
              type="button"
              class="button button-secondary button-small button-destructive"
              [attr.aria-expanded]="panel() === 'end'"
              [attr.data-testid]="'series-end-' + s.id"
              (click)="open('end')"
            >
              {{ c.end }}
            </button>
          }
        }
      </div>

      @switch (panel()) {
        @case ('change') {
          <form class="panel form" (submit)="check($event)" novalidate [attr.aria-label]="c.change">
            <p class="secondary-text">{{ c.changeHint }}</p>
            <div class="field-row">
              <div class="field">
                <label [for]="id('weekday')">{{ c.weekday }}</label>
                <select [id]="id('weekday')" [name]="id('weekday')" (change)="edit('weekday', $any($event.target).value)">
                  @for (d of weekdays; track d) {
                    <option [value]="d" [selected]="d === draft().weekday">{{ day(d) }}</option>
                  }
                </select>
              </div>
              <div class="field">
                <label [for]="id('start')">{{ c.start }}</label>
                <input [id]="id('start')" [name]="id('start')" type="text" appTime24 [value]="draft().startTime"
                       (input)="edit('startTime', $any($event.target).value)" />
              </div>
              <div class="field">
                <label [for]="id('end')">{{ c.endTime }}</label>
                <input [id]="id('end')" [name]="id('end')" type="text" appTime24 [value]="draft().endTime"
                       [attr.aria-invalid]="fieldError() ? 'true' : null"
                       (input)="edit('endTime', $any($event.target).value)" />
              </div>
            </div>
            <div class="field-row">
              <div class="field">
                <label [for]="id('location')">{{ c.location }}</label>
                <input [id]="id('location')" [name]="id('location')" type="text" maxlength="120" autocomplete="off"
                       [value]="draft().location" (input)="edit('location', $any($event.target).value)" />
              </div>
              <div class="field">
                <label [for]="id('until')">{{ c.validUntil }}</label>
                <input [id]="id('until')" [name]="id('until')" type="date" [value]="draft().validUntil"
                       (input)="edit('validUntil', $any($event.target).value)" />
              </div>
            </div>
            @if (s.type === 'PRACTICE') {
              <app-pre-training-fields
                [idPrefix]="'series-' + s.id"
                [enabled]="draft().preTraining"
                [title]="draft().preTrainingTitle"
                [time]="draft().preTrainingTime"
                [practiceStart]="draft().startTime"
                [titleError]="preErrors().preTrainingTitle"
                [timeError]="preErrors().preTrainingTime"
                (enabledChange)="editPre({ preTraining: $event })"
                (titleChange)="editPre({ preTrainingTitle: $event })"
                (timeChange)="editPre({ preTrainingTime: $event })"
                (edited)="follow.edited()"
              />
            }
            @if (fieldError(); as m) {
              <p class="field-error">{{ m }}</p>
            }
            @if (preview(); as p) {
              <app-series-preview [preview]="p" />
            } @else if (stale()) {
              <p class="secondary-text">{{ c.recheck }}</p>
            }
            <div class="buttons">
              @if (preview() && changesSomething()) {
                <button type="button" class="button button-primary button-small" data-testid="series-apply"
                        [disabled]="busy()" [attr.aria-busy]="busy() === 'apply' ? 'true' : null" (click)="apply()">
                  {{ c.apply }}
                </button>
              } @else {
                <button type="submit" class="button button-primary button-small" data-testid="series-check"
                        [disabled]="busy()" [attr.aria-busy]="busy() === 'check' ? 'true' : null">
                  {{ c.check }}
                </button>
              }
              <button type="button" class="button button-secondary button-small" (click)="open(null)">{{ c.cancel }}</button>
            </div>
          </form>
        }
        @case ('holidays') {
          <form class="panel form" (submit)="holidays($event)" novalidate [attr.aria-label]="x.addException">
            <p class="secondary-text">{{ x.exceptionHint }}</p>
            <div class="field-row">
              <div class="field">
                <label [for]="id('h-from')">{{ x.from }}</label>
                <input [id]="id('h-from')" [name]="id('h-from')" type="date" [value]="hFrom()" (input)="setHoliday('from', $any($event.target).value)"
                       [attr.aria-invalid]="hErrors().from ? 'true' : null" [attr.aria-describedby]="hErrors().from ? id('h-from-error') : null" />
                @if (hErrors().from; as m) {
                  <p class="field-error" [id]="id('h-from-error')">{{ m }}</p>
                }
              </div>
              <div class="field">
                <label [for]="id('h-until')">{{ x.until }}</label>
                <input [id]="id('h-until')" [name]="id('h-until')" type="date" [value]="hUntil()" (input)="setHoliday('until', $any($event.target).value)"
                       [attr.aria-invalid]="hErrors().until ? 'true' : null" [attr.aria-describedby]="hErrors().until ? id('h-until-error') : null" />
                @if (hErrors().until; as m) {
                  <p class="field-error" [id]="id('h-until-error')">{{ m }}</p>
                }
              </div>
              <div class="field">
                <label [for]="id('h-reason')">{{ x.reason }}</label>
                <input [id]="id('h-reason')" [name]="id('h-reason')" type="text" maxlength="200" autocomplete="off" [value]="hReason()" (input)="setHoliday('reason', $any($event.target).value)"
                       [attr.aria-invalid]="hErrors().reason ? 'true' : null" [attr.aria-describedby]="hErrors().reason ? id('h-reason-error') : null" />
                @if (hErrors().reason; as m) {
                  <p class="field-error" [id]="id('h-reason-error')">{{ m }}</p>
                }
              </div>
            </div>
            <div class="buttons">
              <button type="submit" class="button button-primary button-small" [disabled]="busy()"
                      [attr.aria-busy]="busy() === 'holidays' ? 'true' : null">{{ x.addException }}</button>
              <button type="button" class="button button-secondary button-small" (click)="open(null)">{{ c.cancel }}</button>
            </div>
          </form>
        }
        @case ('end') {
          <form class="panel form" (submit)="askEnd($event)" novalidate [attr.aria-label]="c.end">
            <p class="secondary-text">{{ c.endHint }}</p>
            <div class="field">
              <label [for]="id('end-from')">{{ c.endFrom }}</label>
              <input [id]="id('end-from')" [name]="id('end-from')" type="date" [value]="endFrom()" (input)="endFrom.set($any($event.target).value)" />
            </div>
            <div class="buttons">
              <button type="submit" class="button button-primary button-small" [attr.data-testid]="'series-end-check-' + s.id"
                      [disabled]="busy()" [attr.aria-busy]="busy() === 'end' ? 'true' : null">{{ c.endCheck }}</button>
              <button type="button" class="button button-secondary button-small" (click)="open(null)">{{ c.cancel }}</button>
            </div>
          </form>
        }
      }
    </article>
    <app-confirm-dialog testId="series-end-dialog" />
  `,
  styles: `
    .series {
      display: grid;
      gap: 10px;
      padding: 14px;
      border: 1.5px solid var(--border);
      border-radius: var(--radius-control);
      background: var(--surface);
      min-width: 0;
    }
    .head {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: flex-start;
      gap: 6px 12px;
    }
    h3,
    p {
      margin: 0;
    }
    h3 {
      font: 800 16px/1.3 var(--font);
    }
    .chip[data-kind='running'] {
      background: var(--primary-soft);
    }
    .actions,
    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .actions .button {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .panel {
      display: grid;
      gap: 12px;
      padding-top: 12px;
      border-top: 1px solid var(--border);
    }
  `,
})
export class SeriesCard {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  protected readonly texts = TEXTS;
  protected readonly c = TEXTS.seriesCard;
  /** Series exceptions use the words of the series page (E-183). */
  protected readonly x = TEXTS.series;
  protected readonly date = date;
  protected readonly weekdays = WEEKDAYS;
  private readonly confirm = viewChild(ConfirmDialog);

  readonly overview = input.required<Overview>();
  /** «Serie ansehen» leads to another page: not inside the assistant «Neues Team». */
  readonly showView = input(true);
  /** After a change: the page loads the series again. */
  readonly changed = output<void>();

  protected readonly panel = signal<Panel>(null);
  protected readonly busy = signal<string | null>(null);
  protected readonly message = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly fieldError = signal<string | null>(null);
  /** Someone else changed the series since it was loaded (TER-35). */
  protected readonly conflict = signal(false);
  protected readonly draft = signal({ weekday: 'MONDAY' as Weekday, startTime: '', endTime: '', location: '', validUntil: '', ...NO_PRE_TRAINING });
  protected readonly preErrors = signal<{ preTrainingTitle?: string; preTrainingTime?: string }>({});
  protected readonly preview = signal<Preview | null>(null);
  /** The pre-training moves with the start of the practice until its time is typed (E-179). */
  protected readonly follow = new PreTrainingFollow();
  /** The draft changed after the last preview. */
  protected readonly stale = signal(false);
  protected readonly hFrom = signal('');
  protected readonly hUntil = signal('');
  protected readonly hReason = signal('');
  protected readonly hErrors = signal<Partial<Record<ExceptionField, string>>>({});
  protected readonly endFrom = signal('');

  private readonly today = computed(() => (this.auth.me()?.now ?? new Date().toISOString()).slice(0, 10));
  protected readonly next = computed(() => {
    const n = this.overview().next;
    return n ? eventDate(n, yearOf(this.auth.me()?.now)) : null;
  });
  protected readonly exceptions = computed(() =>
    this.overview()
      .series.exceptions.map((e) => `${e.reason} (${date(e.startDate)} – ${date(e.endDate)})`)
      .join(', '),
  );
  protected readonly changesSomething = computed(() => changesSomething(this.preview()));

  protected id(part: string): string {
    return `series-${this.overview().series.id}-${part}`;
  }

  protected day(d: Weekday): string {
    return TEXTS.eventForm.weekdays[d];
  }

  protected open(panel: Panel): void {
    const s = this.overview().series;
    this.panel.set(this.panel() === panel ? null : panel);
    this.preview.set(null);
    this.stale.set(false);
    this.fieldError.set(null);
    this.error.set(null);
    this.draft.set({
      weekday: s.weekday,
      startTime: s.startTime,
      endTime: s.endTime,
      location: s.location?.name ?? '',
      validUntil: s.validUntil ?? '',
      ...valuesOfSeries(s),
    });
    this.preErrors.set({});
    this.follow.reset(s.startTime);
    this.hFrom.set(this.today());
    this.hUntil.set(this.today());
    this.hReason.set('');
    this.hErrors.set({});
    this.endFrom.set(this.today());
  }

  protected setHoliday(field: ExceptionField, value: string): void {
    ({ from: this.hFrom, until: this.hUntil, reason: this.hReason })[field].set(value);
    this.hErrors.update((e) => ({ ...e, [field]: undefined }));
  }

  protected edit(field: 'weekday' | 'startTime' | 'endTime' | 'location' | 'validUntil', value: string): void {
    const moved = field === 'startTime' ? this.follow.moved(value, this.draft()) : null;
    this.draft.update((d) => ({ ...d, [field]: value, ...(moved ? { preTrainingTime: moved } : {}) }));
    if (this.preview()) this.stale.set(true);
    this.preview.set(null);
  }

  protected editPre(patch: Partial<PreTrainingValues>): void {
    this.draft.update((d) => ({ ...d, ...patch }));
    this.preErrors.set({});
    if (this.preview()) this.stale.set(true);
    this.preview.set(null);
  }

  /** The changed series as input: everything else stays as it is. */
  private input(): SeriesInput {
    const s = this.overview().series;
    const d = this.draft();
    const name = d.location.trim();
    return {
      type: s.type,
      title: s.title,
      teamIds: s.teamIds,
      weekday: d.weekday,
      startTime: d.startTime,
      endTime: d.endTime,
      validFrom: s.validFrom,
      validUntil: d.validUntil || null,
      location: name ? (s.location && s.location.name === name ? s.location : { name }) : null,
      responseDeadlineHours: s.responseDeadlineHours,
      attendanceCheck: s.attendanceCheck,
      optionalTeamIds: s.optionalTeamIds,
      preTraining: seriesPreTraining({ ...d, type: s.type, date: '', start: d.startTime }),
      version: s.version,
    };
  }

  /** «Auswirkung prüfen» (TER-19). */
  protected async check(domEvent: Event): Promise<void> {
    domEvent.preventDefault();
    // Times typed without leaving the field count as they are sent (E-163)
    const times = checkTimes(this.draft(), ['startTime', 'endTime', ...(this.draft().preTraining ? (['preTrainingTime'] as const) : [])]);
    const d = times.values;
    this.draft.set(d);
    const errors = { ...preTrainingErrors({ ...d, type: this.overview().series.type, date: '', start: d.startTime }) };
    if (times.errors.preTrainingTime) errors.preTrainingTime = times.errors.preTrainingTime;
    this.preErrors.set(errors);
    this.fieldError.set(times.errors.startTime ?? times.errors.endTime ?? null);
    if (Object.keys(errors).length > 0 || this.fieldError()) return;
    await this.run('check', async () => {
      this.preview.set(
        await firstValueFrom(
          this.http.post<Preview>(`/api/series/${this.overview().series.id}/preview`, this.input()),
        ),
      );
      this.stale.set(false);
      return null;
    });
  }

  protected async apply(): Promise<void> {
    const done = await this.run('apply', async () => {
      await firstValueFrom(this.http.put(`/api/series/${this.overview().series.id}`, this.input()));
      return this.c.applied;
    });
    if (done) {
      this.panel.set(null);
      this.changed.emit();
    }
  }

  protected async holidays(domEvent: Event): Promise<void> {
    domEvent.preventDefault();
    const reason = this.hReason().trim();
    // The same check and words as on the series page (E-183)
    this.hErrors.set(exceptionErrors({ from: this.hFrom(), until: this.hUntil(), reason }));
    const first = Object.keys(this.hErrors())[0];
    if (first) {
      document.getElementById(this.id(`h-${first}`))?.focus();
      return;
    }
    // First what the holidays take away, then the question (TER-07, E-167)
    const url = `/api/series/${this.overview().series.id}/exceptions`;
    const h: Holidays = { startDate: this.hFrom(), endDate: this.hUntil(), reason };
    let p: Preview | null = null;
    await this.run('holidays', async () => {
      p = await firstValueFrom(this.http.post<Preview>(`${url}/preview`, h));
      return null;
    });
    if (!p) return;
    this.confirm()?.ask({
      title: this.x.addExceptionTitle,
      text: holidaysText(h, p),
      confirm: this.x.addException,
      action: async () => {
        const done = await this.run('holidays', async () => {
          await firstValueFrom(this.http.post(url, h));
          return this.x.exceptionCreated(reason);
        });
        if (done) {
          this.panel.set(null);
          this.changed.emit();
        }
      },
    });
  }

  /** «Serie beenden»: first what goes, then the question (TER-20). */
  protected async askEnd(domEvent: Event): Promise<void> {
    domEvent.preventDefault();
    const from = this.endFrom();
    if (!from) {
      this.fieldError.set(TEXTS.seriesNew.required);
      return;
    }
    let p: Preview | null = null;
    await this.run('end', async () => {
      p = await firstValueFrom(this.http.post<Preview>(`/api/series/${this.overview().series.id}/end/preview`, { from }));
      return null;
    });
    if (!p) return;
    const preview = p as Preview;
    this.confirm()?.ask({
      title: this.c.endTitle,
      text: this.c.endText(date(from), preview.removed, preview.cancelled),
      confirm: this.c.endConfirm,
      destructive: true,
      action: async () => {
        const done = await this.run('end', async () => {
          await firstValueFrom(this.http.post(`/api/series/${this.overview().series.id}/end`, { from }));
          return this.c.endDone;
        });
        if (done) {
          this.panel.set(null);
          this.changed.emit();
        }
      },
    });
  }

  /** «Aktuellen Stand laden» (TER-35): the page loads the series again, the draft goes. */
  protected reloadCurrent(): void {
    this.error.set(null);
    this.conflict.set(false);
    this.panel.set(null);
    this.changed.emit();
  }

  private async run(key: string, action: () => Promise<string | null>): Promise<boolean> {
    if (this.busy()) return false;
    this.busy.set(key);
    this.error.set(null);
    this.fieldError.set(null);
    this.conflict.set(false);
    this.message.set(null);
    try {
      const text = await action();
      if (text) this.message.set(text);
      return true;
    } catch (e) {
      const fields = Object.values(fieldErrorsOf(e));
      if (fields.length > 0) this.fieldError.set(fields.join(' '));
      else this.error.set(errorText(e));
      this.conflict.set(errorRule(e) === 'TER-35');
      return false;
    } finally {
      this.busy.set(null);
    }
  }
}
