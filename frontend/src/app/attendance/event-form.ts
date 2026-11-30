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
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type {
  EventLocation,
  Series,
  SeriesInput,
  Match,
  MatchInput,
  Team,
  EventDetail,
  EventInput,
  EventType,
  MeetingPoint,
  EventVariant,
} from '../api/types';
import { AuthService } from '../core/auth.service';
import { fieldErrorsOf, errorRule, errorStatus, errorText } from '../core/error-text';
import { FeedbackService } from '../core/feedback.service';
import { TEXTS } from '../core/texts';
import { zurich } from '../core/time';
import { showModal } from '../core/dialog';
import { FEATURES } from '../core/features';
import { ConfirmDialog } from '../core/confirm-dialog';
import {
  API_FIELDS,
  EMPTY,
  WEEKDAYS,
  matchRow,
  startPageChoices,
  startPageDays,
  valuesOfEventDetail,
  valuesOfSeriesData,
  type Field,
  type FormValues,
  type MatchRow,
} from './event-form-model';
import { checkForm, variantDefaults } from './event-form-checks';
import { PreTrainingFields } from './pre-training-fields';
import { SeriesPreviewBox, type SeriesPreview } from './series-preview';
import { PreTrainingFollow, eventPreTraining, seriesPreTraining } from './pre-training-form';
import { Time24 } from '../core/time-field';

type FormMode = 'new' | 'event' | 'series';
/** After saving, the form leaves the history: «Zurück» does not lead into it again (review B9). */
const DONE = { replaceUrl: true };

/**
 * Create an event (`/termine/neu`, `?art=serie` for a series), edit and cancel an event
 * (`/termine/:eventId/bearbeiten`) and edit a series (`/serien/:seriesId/bearbeiten`).
 * TER-01, TER-04 to TER-06, TER-08, TER-10, TER-11. Match days with matches, meeting point and
 * Google Maps link (AUF-10 to AUF-16).
 */
@Component({
  selector: 'app-event-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PreTrainingFields, Time24, SeriesPreviewBox, ConfirmDialog],
  templateUrl: './event-form.html',
  styleUrl: './event-form.css',
})
export class EventForm {
  private readonly changes = inject(ChangeDetectorRef);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly feedback = inject(FeedbackService);
  protected readonly texts = TEXTS;
  protected readonly startPageChoices = startPageChoices;
  protected readonly weekdays = WEEKDAYS;
  protected readonly timeFields: { field: 'start' | 'end'; label: string }[] = [
    { field: 'start', label: TEXTS.eventForm.start },
    { field: 'end', label: TEXTS.eventForm.end },
  ];
  protected readonly periodFields: { field: 'validFrom' | 'validUntil'; label: string }[] = [
    { field: 'validFrom', label: TEXTS.eventForm.validFrom },
    { field: 'validUntil', label: TEXTS.eventForm.validUntil },
  ];

  /** Route `/termine/:eventId/bearbeiten` */
  readonly eventId = input<string | undefined>();
  /** Route `/serien/:seriesId/bearbeiten` */
  readonly seriesId = input<string | undefined>();
  /** Query `?art=serie` on `/termine/neu` */
  // eslint-disable-next-line @angular-eslint/no-input-rename -- query parameter `?art=` is part of the browser URL and stays German (NF-40)
  readonly kind = input<string | undefined>(undefined, { alias: 'art' });

  protected readonly mode = computed<FormMode>(() =>
    this.eventId() ? 'event' : this.seriesId() ? 'series' : 'new',
  );
  /** Fields of a series (weekday, period) instead of a single date. */
  protected readonly asSeries = computed(
    () => this.mode() === 'series' || (this.mode() === 'new' && this.kind() === 'serie'),
  );

  protected readonly values = signal<FormValues>({ ...EMPTY });
  protected readonly event = signal<EventDetail | null>(null);
  protected readonly series = signal<Series | null>(null);
  /** Teams to choose from: for coaches and admins all of the current season (E-69). */
  protected readonly teams = signal<Team[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  /** Someone else changed the event or series since it was loaded (TER-35): what was typed stays until reloaded. */
  protected readonly conflict = signal<string | null>(null);
  protected readonly fieldErrors = signal<Partial<Record<Field | 'reason', string>>>({});
  /** `save` or `cancelEvent`: aria-busy only there, `disabled` for all. */
  protected readonly runningAction = signal<string | null>(null);
  protected readonly saving = computed(() => this.runningAction() !== null);
  protected readonly reason = signal('');
  protected readonly matches = signal<MatchRow[]>([]);
  /** «Serie bearbeiten»: what the change does, shown before it is saved (TER-19). Any change of a field drops it. */
  protected readonly seriesPreview = signal<SeriesPreview | null>(null);
  /** Field errors of the matches, key `<key>-opponent` or `<key>-time`. */
  protected readonly matchErrors = signal<Record<string, string>>({});
  private nextKey = 1;

  protected readonly matchDay = computed(() => !this.asSeries() && this.values().type === 'MATCH_DAY');
  /** Field «Enddatum» of a single event, behind the switch `multiDayEvents` (E-170). */
  protected readonly multiDay = computed(() => FEATURES.multiDayEvents && !this.asSeries() && !this.matchDay());

  private readonly cancelDialog = viewChild<ElementRef<HTMLDialogElement>>('cancelDialog');
  private readonly attendanceOffDialog = viewChild<ElementRef<HTMLDialogElement>>('attendanceOffDialog');
  private readonly reasonField = viewChild<ElementRef<HTMLInputElement>>('reasonField');
  private readonly confirm = viewChild(ConfirmDialog);
  /** Deleting is for admins (RR-08, E-168). */
  protected readonly canDelete = computed(() => this.auth.isAdmin());

  /** Who may create and edit: coaches (in any team) and admins (TER-11). */
  protected readonly canCreate = computed(() => this.auth.canManage());

  /** A special permission does not reach the teams of the event (RR-11): they stay as they are. */
  protected readonly teamsLocked = computed(
    () => this.mode() === 'event' && !!this.event()?.myGrant && !this.auth.canManage(),
  );

  /** Whether the form is shown. Otherwise a notice is shown there (`notice()`). */
  protected readonly editable = computed(() => {
    switch (this.mode()) {
      case 'new':
        return this.canCreate();
      case 'event':
        return this.event()?.canEdit === true;
      case 'series':
        // Series: admins and coaches (of any team, E-69) may edit (TER-11, RR-03)
        return !!this.series() && this.auth.canManage();
    }
  });

  protected readonly notice = computed(() => {
    if (this.loading() || this.error()) return null;
    if (this.mode() === 'event' && this.event() && !this.event()!.canEdit) {
      const t = this.event()!;
      const coach =
        t.teams.some((x) => x.myTeamRole === 'COACH') || this.auth.canManage() || !!t.myGrant;
      // Planned and ahead, yet not editable: its season is in the archive (SAI-02)
      const over = t.status === 'CANCELLED' || Date.parse(t.end) <= Date.parse(this.auth.me()?.now ?? new Date().toISOString());
      if (!coach) return TEXTS.common.noPermission;
      return over ? TEXTS.eventForm.notEditable : TEXTS.eventForm.notEditableArchived;
    }
    return this.editable() ? null : TEXTS.common.noPermission;
  });

  protected readonly title = computed(() => {
    switch (this.mode()) {
      case 'new':
        return TEXTS.eventForm.newTitle;
      case 'event':
        return TEXTS.eventForm.editTitle;
      case 'series':
        return TEXTS.eventForm.editSeriesTitle;
    }
  });

  /**
   * Event types to choose from. New single events: all three (AUF-16). An existing match day stays a
   * match day, series are practices or other events.
   */
  protected readonly types = computed<EventType[]>(() => {
    if (this.event()?.type === 'MATCH_DAY') return ['MATCH_DAY'];
    if (this.mode() === 'new' && !this.asSeries()) return ['PRACTICE', 'MATCH_DAY', 'OTHER'];
    return ['PRACTICE', 'OTHER'];
  });

  /** Variants of the first chosen team (by name), loaded when the choice of teams changes (VAR-03). */
  protected readonly variants = signal<EventVariant[]>([]);
  private variantsOf: string | null = null;

  /** Chosen teams in the order they are shown. */
  protected readonly chosenTeams = computed(() =>
    this.teams().filter((t) => this.values().teamIds.includes(t.id)),
  );

  /** Several teams: each one is expected or invited without obligation (TER-15). Not for match days. */
  protected readonly participationChoice = computed(
    () => !this.matchDay() && this.values().teamIds.length > 1 && this.chosenTeams().length > 1,
  );

  /** The team's own variants that fit the type; the field «Variante» appears if there is one (VAR-03). */
  protected readonly ownVariants = computed(() =>
    this.asSeries()
      ? []
      : this.variants().filter((v) => !v.standard && v.eventType === this.values().type),
  );

  /** Name of the standard variant of the type, for the first entry of the field «Variante». */
  protected readonly standardVariant = computed(
    () =>
      this.variants().find((v) => v.standard && v.kind === this.values().type)?.name ??
      TEXTS.events.type[this.values().type],
  );

  /** Teams of the series or event in which the person is not a member. They are kept. */
  protected readonly moreTeams = computed(() => {
    const visible = new Set(this.teams().map((t) => t.id));
    return this.values().teamIds.filter((id) => !visible.has(id)).length;
  });

  protected readonly back = computed(() => {
    const t = this.eventId();
    const s = this.seriesId();
    return t ? ['/termine', t] : s ? ['/serien', s] : ['/termine'];
  });

  constructor() {
    effect(() => {
      const eventId = this.eventId();
      const seriesId = this.seriesId();
      untracked(() => void this.load(eventId, seriesId));
    });
    effect(() => {
      const first = this.chosenTeams()[0]?.id ?? null;
      untracked(() => void this.loadVariants(first));
    });
    // A new event or series starts with the defaults of its variant, again when type, team or variant change (E-164)
    effect(() => {
      const defaults = this.defaults();
      if (!defaults || this.mode() !== 'new') return;
      // What was set by hand stays, unless type or variant were chosen again since
      const apply: Partial<FormValues> = JSON.parse(defaults);
      this.touched.forEach((field) => delete apply[field]);
      untracked(() => this.values.update((w) => ({ ...w, ...apply })));
    });
  }

  /** The defaults of the variant as text, so they apply only when they change, not on every keystroke (VAR-09). */
  private readonly defaults = computed(() => {
    const d = variantDefaults(this.variants(), this.values().type, this.asSeries() ? '' : this.values().variantId);
    return d ? JSON.stringify(d) : null;
  });

  /** Variants of the first chosen team; a chosen variant of another team is dropped. */
  private async loadVariants(teamId: string | null): Promise<void> {
    if (teamId === this.variantsOf) return;
    this.variantsOf = teamId;
    if (!teamId) {
      this.variants.set([]);
      return;
    }
    try {
      const variants = await firstValueFrom(
        this.http.get<EventVariant[]>(`/api/teams/${teamId}/event-variants`),
      );
      if (this.variantsOf !== teamId) return;
      this.variants.set(variants);
      const chosen = this.values().variantId;
      if (chosen && !variants.some((v) => v.id === chosen)) this.set('variantId', '');
    } catch {
      // Without the variants the form still works: the standard variant applies
      this.variants.set([]);
    }
  }

  /** Choosing a variant for a new event fills in its defaults (VAR-09, see `defaults`). */
  protected selectVariant(id: string): void {
    this.touched.clear();
    this.set('variantId', id);
  }

  /** Defaults of the variant changed by hand (VAR-09, E-164). */
  private readonly touched = new Set<'responseDeadline' | 'attendanceCheck'>();

  protected setParticipation(teamId: string, optional: boolean): void {
    const ids = this.values().optionalTeamIds.filter((id) => id !== teamId);
    this.set('optionalTeamIds', optional ? [...ids, teamId] : ids);
    this.participationError.set(null);
  }

  protected readonly participationError = signal<string | null>(null);

  /** The teams invited without obligation among the chosen ones; none for a match day. */
  private optionalTeams(): string[] {
    const w = this.values();
    return this.matchDay() ? [] : w.optionalTeamIds.filter((id) => w.teamIds.includes(id));
  }

  /** The pre-training moves with the start of the practice until its time is typed (E-179). */
  protected readonly follow = new PreTrainingFollow();

  protected set<F extends Field>(field: F, value: FormValues[F]): void {
    const moved = field === 'start' ? this.follow.moved(value as string, this.values()) : null;
    this.values.update((w) => ({ ...w, [field]: value, ...(moved ? { preTrainingTime: moved } : {}) }));
    this.seriesPreview.set(null);
    if (field === 'responseDeadline' || field === 'attendanceCheck') this.touched.add(field);
    if (this.fieldErrors()[field]) {
      this.fieldErrors.update((f) => ({ ...f, [field]: undefined }));
    }
  }

  protected selectType(type: EventType): void {
    const old = this.values();
    const defaultTitle = Object.values(TEXTS.events.type) as string[];
    this.touched.clear();
    this.set('type', type);
    if (!old.title || defaultTitle.includes(old.title)) {
      this.set('title', TEXTS.events.type[type]);
    }
    if (type === 'MATCH_DAY' && this.matches().length === 0) {
      this.addMatch();
    }
  }

  protected addMatch(): void {
    const key = this.nextKey++;
    this.matches.update((z) => [
      ...z,
      {
        key,
        id: null,
        source: 'MANUAL',
        opponent: '',
        time: this.values().start,
        home: true,
        result: null,
        missingAtSu: false,
      },
    ]);
  }

  protected removeMatch(key: number): void {
    this.matches.update((z) => z.filter((x) => x.key !== key));
  }

  protected setMatch<F extends 'opponent' | 'time' | 'home'>(
    key: number,
    field: F,
    value: MatchRow[F],
  ): void {
    this.matches.update((z) =>
      z.map((x) => (x.key === key ? { ...x, [field]: value } : x)),
    );
    const k = `${key}-${field}`;
    if (this.matchErrors()[k]) {
      this.matchErrors.update((f) => {
        const copy = { ...f };
        delete copy[k];
        return copy;
      });
    }
  }

  protected matchErrorId(key: number, field: 'opponent' | 'time'): string | null {
    return this.matchErrors()[`${key}-${field}`]
      ? `match-${key}-${field}-error`
      : null;
  }

  protected toggleTeam(teamId: string, checked: boolean): void {
    const ids = this.values().teamIds.filter((id) => id !== teamId);
    this.set('teamIds', checked ? [...ids, teamId] : ids);
    this.participationError.set(null);
  }

  protected selectKind(kind: 'single' | 'series'): void {
    this.fieldErrors.set({});
    void this.router.navigate(['/termine/neu'], {
      queryParams: { art: kind === 'series' ? 'serie' : null },
      replaceUrl: true,
    });
  }

  protected errorId(field: Field | 'reason'): string | null {
    return this.fieldErrors()[field] ? `event-${field}-error` : null;
  }

  async save(domEvent: Event): Promise<void> {
    domEvent.preventDefault();
    if (this.saving()) return;
    if (!this.validate()) return;
    // Switching off an event with recorded attendance asks first; the data is kept (PRS-08).
    const before = this.event();
    if (
      this.mode() === 'event' &&
      before?.attendanceCheck &&
      before.attendanceRecorded &&
      !this.values().attendanceCheck
    ) {
      showModal(this.attendanceOffDialog()?.nativeElement, this.changes);
      return;
    }
    await this.submit();
  }

  protected closeAttendanceOff(): void {
    this.attendanceOffDialog()?.nativeElement.close();
  }

  protected async confirmAttendanceOff(): Promise<void> {
    if (this.saving()) return;
    await this.submit();
    this.closeAttendanceOff();
  }

  private async submit(): Promise<void> {
    this.runningAction.set('save');
    this.error.set(null);
    try {
      switch (this.mode()) {
        case 'new':
          if (this.asSeries()) {
            const s = await firstValueFrom(this.http.post<Series>('/api/series', this.seriesData()));
            this.feedback.set(TEXTS.eventForm.seriesCreated);
            await this.router.navigate(['/serien', s.id], DONE);
          } else {
            const t = await firstValueFrom(
              this.http.post<EventDetail>('/api/events', this.eventData()),
            );
            const matchErrors = await this.saveMatches(t, null);
            this.feedback.set(matchErrors ?? TEXTS.eventForm.created);
            await this.router.navigate(['/termine', t.id], DONE);
          }
          break;
        case 'event': {
          const before = this.event()!;
          const t = await firstValueFrom(
            this.http.put<EventDetail>(`/api/events/${before.id}`, this.eventData()),
          );
          const rescheduled = Date.parse(t.start) !== Date.parse(before.start);
          const matchErrors = await this.saveMatches(t, before);
          this.feedback.set(
            matchErrors ??
              (rescheduled ? TEXTS.eventForm.rescheduled : TEXTS.eventForm.saved),
          );
          await this.router.navigate(['/termine', t.id], DONE);
          break;
        }
        case 'series': {
          if (!this.seriesPreview()) {
            // First what the change does to the upcoming events, then «Änderungen übernehmen» (TER-19, E-165)
            const url = `/api/series/${this.series()!.id}/preview`;
            this.seriesPreview.set(await firstValueFrom(this.http.post<SeriesPreview>(url, this.seriesData())));
            break;
          }
          const s = await firstValueFrom(
            this.http.put<Series>(`/api/series/${this.series()!.id}`, this.seriesData()),
          );
          this.feedback.set(TEXTS.eventForm.saved);
          await this.router.navigate(['/serien', s.id], DONE);
          break;
        }
      }
    } catch (e) {
      this.showErrors(e);
    } finally {
      this.runningAction.set(null);
    }
  }

  protected openCancel(): void {
    this.reason.set('');
    this.fieldErrors.update((f) => ({ ...f, reason: undefined }));
    showModal(this.cancelDialog()?.nativeElement, this.changes);
  }

  protected closeCancel(): void {
    this.cancelDialog()?.nativeElement.close();
  }

  async cancelEvent(domEvent: Event): Promise<void> {
    domEvent.preventDefault();
    if (this.saving()) return;
    const reason = this.reason().trim();
    if (!reason) {
      this.fieldErrors.update((f) => ({ ...f, reason: TEXTS.eventForm.reasonRequired }));
      this.reasonField()?.nativeElement.focus();
      return;
    }
    this.runningAction.set('cancelEvent');
    try {
      const id = this.event()!.id;
      await firstValueFrom(this.http.post<EventDetail>(`/api/events/${id}/cancel`, { reason: reason }));
      this.closeCancel();
      this.feedback.set(TEXTS.eventForm.cancelled);
      await this.router.navigate(['/termine', id], DONE);
    } catch (e) {
      this.closeCancel();
      this.showErrors(e);
    } finally {
      this.runningAction.set(null);
    }
  }

  /** An admin deletes an event entered by mistake, as long as nobody has responded (RR-08, E-168). */
  protected askDelete(): void {
    const { id, seriesId } = this.event()!;
    this.confirm()?.ask({
      title: TEXTS.eventForm.deleteTitle,
      text: TEXTS.eventForm.deleteText,
      confirm: TEXTS.eventForm.deleteEvent,
      destructive: true,
      action: async () => {
        try {
          await firstValueFrom(this.http.delete<void>(`/api/events/${id}`));
          // The series page says so; the list of events simply no longer has it
          if (seriesId) this.feedback.set(TEXTS.eventForm.deleted);
          await this.router.navigate(seriesId ? ['/serien', seriesId] : ['/termine'], DONE);
        } catch (e) {
          this.showErrors(e);
        }
      },
    });
  }

  private eventData(): EventInput {
    const w = this.values();
    const before = this.event();
    return {
      type: w.type,
      title: w.title.trim(),
      start: zurich(w.date, w.start),
      // A match day ends on its day; a single event may end on a later one (E-170)
      end: zurich(this.matchDay() || !w.endDate ? w.date : w.endDate, w.end),
      teamIds: w.teamIds,
      location: this.location(before?.location ?? null, true),
      notes: w.notes.trim() || null,
      responseDeadlineHours: Number(w.responseDeadline),
      meetingPoint: this.matchDay() ? this.meetingPoint() : (before?.meetingPoint ?? null),
      attendanceCheck: w.attendanceCheck,
      variantId: this.variants().some((v) => v.id === w.variantId && v.eventType === w.type)
        ? w.variantId
        : null,
      optionalTeamIds: this.optionalTeams(),
      preTraining: eventPreTraining(w),
      startPageDays: startPageDays(w),
      version: before?.version ?? null,
    };
  }

  /**
   * Meeting point of a match day on the day of the match day (AUF-12); without a place: none. The time may
   * stay open, the timeline then suggests a departure (TML-04).
   */
  private meetingPoint(): MeetingPoint | null {
    const w = this.values();
    const location = w.meetingPointLocation.trim();
    if (!location) return null;
    return { time: w.meetingPointTime ? zurich(w.date, w.meetingPointTime) : null, location: location };
  }

  /**
   * Matches of a match day after saving the event: create new ones, save changed ones, delete removed
   * ones (AUF-14, AUF-16). Imported matches stay untouched, unless swiss unihockey no longer delivers
   * them: then they may be removed (SUH-06). Returns a message if something failed; the event
   * itself is already saved then.
   */
  private async saveMatches(t: EventDetail, before: EventDetail | null): Promise<string | null> {
    if (t.type !== 'MATCH_DAY') return null;
    const date = this.values().date;
    const rows = this.matches();
    const previous = new Map((before?.matches ?? []).map((m) => [m.id, m]));
    try {
      for (const m of previous.values()) {
        const deletable = m.source === 'MANUAL' || m.missingAtSu;
        if (deletable && !rows.some((z) => z.id === m.id)) {
          await firstValueFrom(this.http.delete<void>(`/api/events/${t.id}/matches/${m.id}`));
        }
      }
      for (const z of rows) {
        if (z.source !== 'MANUAL') continue;
        const data: MatchInput = {
          opponent: z.opponent.trim(),
          startTime: zurich(date, z.time),
          home: z.home,
          result: z.result,
        };
        const old = z.id ? previous.get(z.id) : undefined;
        if (!old) {
          await firstValueFrom(this.http.post<Match>(`/api/events/${t.id}/matches`, data));
        } else if (
          old.opponent !== data.opponent ||
          old.home !== data.home ||
          Date.parse(old.startTime) !== Date.parse(data.startTime)
        ) {
          await firstValueFrom(this.http.put<Match>(`/api/events/${t.id}/matches/${z.id}`, data));
        }
      }
      return null;
    } catch (e) {
      return TEXTS.eventForm.matchesError(errorText(e));
    }
  }

  private seriesData(): SeriesInput {
    const w = this.values();
    return {
      type: w.type === 'OTHER' ? 'OTHER' : 'PRACTICE',
      title: w.title.trim(),
      teamIds: w.teamIds,
      weekday: w.weekday,
      startTime: w.start,
      endTime: w.end,
      validFrom: w.validFrom,
      validUntil: w.validUntil || null,
      location: this.location(this.series()?.location ?? null, false),
      responseDeadlineHours: Number(w.responseDeadline),
      attendanceCheck: w.attendanceCheck,
      optionalTeamIds: this.optionalTeams(),
      preTraining: seriesPreTraining(w),
      version: this.series()?.version ?? null,
    };
  }

  /**
   * Location from the name and (for single events) the Google Maps link (AUF-10, AUF-11). Address and
   * coordinates of an existing location stay as long as the name is the same; for series also the link.
   */
  private location(previous: EventLocation | null | undefined, withLink: boolean): EventLocation | null {
    const name = this.values().location.trim();
    if (!name) return null;
    const base: EventLocation = previous && previous.name === name ? { ...previous } : { name };
    if (withLink) {
      base.mapsUrl = this.values().mapsUrl.trim() || null;
    }
    return base;
  }

  /** Check the fields in the browser (`event-form-checks.ts`); the backend checks the other rules. */
  private validate(): boolean {
    const optional = this.optionalTeams();
    const check = checkForm(this.values(), {
      asSeries: this.asSeries(), matchDay: this.matchDay(), optionalTeamIds: optional, matches: this.matches(),
    });
    // Times typed without leaving the field are shown as they are sent (E-163)
    this.values.set(check.values);
    this.matches.set(check.matches);
    this.participationError.set(check.fields.optionalTeamIds ?? null);
    this.matchErrors.set(check.matchFields);
    this.fieldErrors.set(check.fields);
    const first = Object.keys(check.fields)[0];
    if (first) {
      document.getElementById(`event-${first}`)?.focus();
      return false;
    }
    const firstMatch = Object.keys(check.matchFields)[0];
    if (firstMatch) {
      document.getElementById(`match-${firstMatch}`)?.focus();
      return false;
    }
    return true;
  }

  /** «Aktuellen Stand laden» after a conflict (TER-35): the values typed are replaced by the stored ones. */
  protected reloadCurrent(): void {
    this.seriesPreview.set(null);
    void this.load(this.eventId(), this.seriesId());
  }

  private showErrors(e: unknown): void {
    if (errorRule(e) === 'TER-35') return this.conflict.set(errorText(e));
    const fields = fieldErrorsOf(e);
    const assigned: Partial<Record<Field, string>> = {};
    // Match day with matches from swiss unihockey: can only be moved within the same day, the message belongs to the date (SUH-05).
    const dateRule = errorRule(e) === 'SUH-05';
    for (const [field, message] of Object.entries(fields)) {
      const target =
        dateRule && field === 'start'
          ? 'date'
          : (API_FIELDS[field] ?? (field.startsWith('location.') ? 'location' : undefined));
      if (target) assigned[target] = message;
    }
    if (Object.keys(assigned).length > 0) {
      this.fieldErrors.set(assigned);
      document.getElementById(`event-${Object.keys(assigned)[0]}`)?.focus();
    } else {
      this.error.set(errorText(e));
    }
  }

  private async load(eventId: string | undefined, seriesId: string | undefined): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    this.conflict.set(null);
    this.fieldErrors.set({});
    this.event.set(null);
    this.series.set(null);
    this.matches.set([]);
    this.matchErrors.set({});
    try {
      await this.loadTeams();
      if (eventId) {
        const t = await firstValueFrom(this.http.get<EventDetail>(`/api/events/${eventId}`));
        this.event.set(t);
        this.addTeams(t.teams);
        this.values.set(valuesOfEventDetail(t));
        this.matches.set((t.matches ?? []).map((m) => matchRow(m, this.nextKey++)));
      } else if (seriesId) {
        const s = await firstValueFrom(this.http.get<Series>(`/api/series/${seriesId}`));
        this.series.set(s);
        this.values.set(valuesOfSeriesData(s));
      } else {
        // New: the team in which the person is coach is preselected if there is exactly one.
        const coach = (this.auth.me()?.memberships ?? []).filter(
          (z) => z.teamRole === 'COACH',
        );
        this.values.set({ ...EMPTY, teamIds: coach.length === 1 ? [coach[0].team.id] : [] });
      }
    } catch (e) {
      const status = errorStatus(e);
      if (status === 404 || status === 400) {
        this.error.set(eventId ? TEXTS.events.notFound : TEXTS.series.notFound);
      } else {
        this.error.set(errorText(e));
      }
    } finally {
      this.follow.reset(this.values().start);
      this.loading.set(false);
    }
  }

  private async loadTeams(): Promise<void> {
    const me = this.auth.me();
    const own = (me?.memberships ?? []).map((z) => z.team);
    const teams = this.auth.canManage()
      ? await firstValueFrom(this.http.get<Team[]>('/api/teams'))
      : own;
    this.teams.set([...teams].sort((a, b) => a.name.localeCompare(b.name, 'de-CH')));
  }

  /** Teams of an existing event that are not among the own ones stay visible and selected. */
  private addTeams(teams: Team[]): void {
    const known = new Set(this.teams().map((t) => t.id));
    const added = teams.filter((t) => !known.has(t.id));
    if (added.length > 0) {
      this.teams.set(
        [...this.teams(), ...added].sort((a, b) => a.name.localeCompare(b.name, 'de-CH')),
      );
    }
  }
}
