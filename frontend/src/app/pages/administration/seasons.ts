import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { Season, NewSeason, SeasonInput } from '../../api/types';
import { AuthService } from '../../core/auth.service';
import { ConfirmDialog } from '../../core/confirm-dialog';
import { fieldErrorsOf, errorText } from '../../core/error-text';
import { LoadError } from '../../core/load-error';
import { FEATURES } from '../../core/features';
import { date, seasonStatus } from '../../core/format';
import { TEXTS } from '../../core/texts';

type Field = 'name' | 'from' | 'until';

/** Shift an ISO date by days or years, without time zones. */
function shiftDate(iso: string, days: number, years = 0): string {
  const [y, m, day] = iso.split('-').map(Number);
  const d = new Date(Date.UTC(y + years, m - 1, day + days));
  return d.toISOString().slice(0, 10);
}

/**
 * Seasons (admin, SAI-06): list with status, create a new season with carry-over from the previous
 * season (SAI-04), switch the current season (SAI-03) after asking (E-136), correct name and period of a season that
 * is not archived (SAI-07), view the archive (SAI-02). Also shown on `/keine-saison` for admins (`embedded`, E-135).
 */
@Component({
  selector: 'app-seasons',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ConfirmDialog, LoadError],
  templateUrl: './seasons.html',
  styleUrl: '../page.css',
  styles: `
    .season {
      display: grid;
      gap: 6px;
      padding: 12px 0;
    }
    .season-header {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 16px;
    }
    .actions a {
      display: inline-flex;
      align-items: center;
      min-height: var(--touch);
      font-weight: 700;
    }
    form .button {
      justify-self: start;
    }
    .edit {
      display: grid;
      gap: 12px;
      padding-top: 8px;
    }
    .edit-buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }
  `,
})
export class Seasons implements OnInit {
  private readonly http = inject(HttpClient);
  protected readonly auth = inject(AuthService);
  protected readonly texts = TEXTS;
  protected readonly date = date;
  protected readonly status = seasonStatus;
  /** Inside the notice `/keine-saison` (E-135): without the page header. */
  readonly embedded = input(false);
  /** A season became the current one. */
  readonly activated = output<void>();
  private readonly confirmDialog = viewChild.required(ConfirmDialog);

  /** The season being corrected (SAI-07) and its values. */
  protected readonly editing = signal<{ id: string; name: string; from: string; until: string } | null>(null);
  protected readonly editErrors = signal<Record<string, string>>({});

  protected readonly seasons = signal<Season[]>([]);
  protected readonly loading = signal(true);
  /**
   * Which action is running: `create` or `activate:<seasonId>`.
   * Only its button carries `aria-busy`, all carry `disabled`.
   */
  protected readonly runningAction = signal<string | null>(null);
  protected readonly saving = computed(() => this.runningAction() !== null);
  protected readonly error = signal<string | null>(null);
  /** The error is about loading the list: «Nochmals versuchen» loads it again (E-172). */
  protected readonly loadFailed = signal(false);
  protected readonly success = signal<string | null>(null);
  protected readonly fieldErrors = signal<Record<string, string>>({});

  protected readonly newSeason = signal<{
    name: string;
    from: string;
    until: string;
    carryOverFrom: string;
  }>({
    name: '',
    from: '',
    until: '',
    carryOverFrom: '',
  });

  protected readonly fields: { field: Field; label: string; type: string }[] = [
    { field: 'name', label: TEXTS.seasons.name, type: 'text' },
    { field: 'from', label: TEXTS.seasons.from, type: 'date' },
    { field: 'until', label: TEXTS.seasons.until, type: 'date' },
  ];

  async ngOnInit(): Promise<void> {
    if (this.auth.isAdmin()) {
      await this.load(true);
    }
  }

  protected set(field: Field | 'carryOverFrom', value: string): void {
    this.newSeason.update((n) => ({ ...n, [field]: value }));
  }

  protected retryLoad(): void {
    this.error.set(null);
    void this.load(this.seasons().length === 0);
  }

  private async load(suggestion: boolean): Promise<void> {
    this.loading.set(true);
    this.loadFailed.set(false);
    try {
      const seasons = await firstValueFrom(this.http.get<Season[]>('/api/seasons'));
      this.seasons.set(seasons);
      if (suggestion) {
        this.suggest(seasons);
      }
    } catch (e) {
      this.error.set(errorText(e));
      this.loadFailed.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  /** Suggestion for the next season: one year after the newest, carry-over from the current one. */
  private suggest(seasons: Season[]): void {
    const newest = seasons[0];
    const current = seasons.find((s) => s.current);
    if (!newest) {
      this.newSeason.set({ name: '', from: '', until: '', carryOverFrom: '' });
      return;
    }
    const from = shiftDate(newest.endDate, 1);
    const until = shiftDate(from, -1, 1);
    const year = Number(from.slice(0, 4));
    this.newSeason.set({
      name: `${year}/${String((year + 1) % 100).padStart(2, '0')}`,
      from,
      until,
      carryOverFrom: current?.id ?? newest.id,
    });
  }

  protected async create(domEvent: Event): Promise<void> {
    domEvent.preventDefault();
    if (this.saving()) return;
    this.success.set(null);
    this.error.set(null);
    const n = this.newSeason();
    const error: Record<string, string> = {};
    if (!n.name.trim()) error['name'] = TEXTS.seasons.nameRequired;
    if (!n.from) error['from'] = TEXTS.seasons.dateRequired;
    if (!n.until) error['until'] = TEXTS.seasons.dateRequired;
    this.fieldErrors.set(error);
    const first = Object.keys(error)[0];
    if (first) {
      document.getElementById(`season-${first}`)?.focus();
      return;
    }

    const input: NewSeason = {
      name: n.name.trim(),
      startDate: n.from,
      endDate: n.until,
      copyFrom: n.carryOverFrom || null,
    };
    this.runningAction.set('create');
    try {
      const season = await firstValueFrom(this.http.post<Season>('/api/seasons', input));
      await this.load(true);
      this.success.set(TEXTS.seasons.created(season.name));
    } catch (e) {
      this.fieldErrors.set(fieldErrorsOf(e, { startDate: 'from', endDate: 'until' }));
      this.error.set(errorText(e));
    } finally {
      this.runningAction.set(null);
    }
  }

  protected startEdit(s: Season): void {
    this.success.set(null);
    this.error.set(null);
    this.editErrors.set({});
    this.editing.set({ id: s.id, name: s.name, from: s.startDate, until: s.endDate });
  }

  protected setEdit(field: Field, value: string): void {
    this.editing.update((e) => (e ? { ...e, [field]: value } : e));
  }

  /** Correct name and period (SAI-07): the backend checks overlap, name and events outside the period. */
  protected async saveEdit(domEvent: Event): Promise<void> {
    domEvent.preventDefault();
    const e = this.editing();
    if (!e || this.saving()) return;
    this.success.set(null);
    this.error.set(null);
    const errors: Record<string, string> = {};
    if (!e.name.trim()) errors['name'] = TEXTS.seasons.nameRequired;
    if (!e.from) errors['from'] = TEXTS.seasons.dateRequired;
    if (!e.until) errors['until'] = TEXTS.seasons.dateRequired;
    this.editErrors.set(errors);
    const first = Object.keys(errors)[0];
    if (first) {
      document.getElementById(`season-edit-${first}`)?.focus();
      return;
    }
    const input: SeasonInput = { name: e.name.trim(), startDate: e.from, endDate: e.until };
    this.runningAction.set(`edit:${e.id}`);
    try {
      const season = await firstValueFrom(this.http.put<Season>(`/api/seasons/${e.id}`, input));
      this.editing.set(null);
      await Promise.all([this.load(false), season.current ? this.auth.load() : Promise.resolve(null)]);
      this.success.set(TEXTS.seasons.saved(season.name));
    } catch (err) {
      this.editErrors.set(fieldErrorsOf(err, { startDate: 'from', endDate: 'until' }));
      this.error.set(errorText(err));
    } finally {
      this.runningAction.set(null);
    }
  }

  /** Asks first and names the consequences (E-136), then switches. */
  protected activate(s: Season): void {
    if (this.saving()) return;
    if (!FEATURES.confirmActivateSeason) {
      void this.switchTo(s);
      return;
    }
    const current = this.seasons().find((c) => c.current);
    this.confirmDialog().ask({
      title: TEXTS.seasons.activateTitle(s.name),
      text: TEXTS.seasons.activateText(s.name, current?.name ?? null, !!current && current.startDate < s.startDate),
      confirm: TEXTS.seasons.activate,
      action: () => this.switchTo(s),
    });
  }

  private async switchTo(s: Season): Promise<void> {
    if (this.saving()) return;
    this.success.set(null);
    this.error.set(null);
    this.runningAction.set(`activate:${s.id}`);
    try {
      await firstValueFrom(this.http.post<void>(`/api/seasons/${s.id}/activate`, null));
      await Promise.all([this.load(false), this.auth.load()]);
      this.success.set(TEXTS.seasons.activated(s.name));
      this.activated.emit();
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.runningAction.set(null);
    }
  }
}
