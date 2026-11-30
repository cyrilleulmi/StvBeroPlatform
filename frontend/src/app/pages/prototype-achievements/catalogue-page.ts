import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  Achievement,
  CATEGORIES,
  Gender,
  GENDER_NAMES,
  KIND_HINTS,
  KIND_NAMES,
  LIMIT_NAMES,
  Look,
  looks,
  RARITY_NAMES,
  Scope,
  SCOPE_NAMES,
  TEAMS,
} from './catalogue';
import { GENERAL, PrototypeState, SERIES, Shown } from './demo';
import { Mascot } from './mascot';
import { Glyph } from './parts';
import { LEVELS, weeksTo } from './series';

/**
 * PROTOTYPE (throwaway): the overview for admins, `/prototyp/errungenschaften/katalog`. The levels of the series with
 * their mascots and every achievement with how to get it, who switches it on, and what would have to be built first.
 * The visitor picks a look per team, writes own names (with a form for women and one for men where they differ),
 * switches achievements off and comments; all of it can be copied as text.
 */
@Component({
  selector: 'app-achievements-catalogue',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Glyph, Mascot],
  templateUrl: './catalogue-page.html',
  styleUrl: './catalogue-page.css',
})
export class CataloguePage {
  protected readonly state = inject(PrototypeState);
  protected readonly kindNames = KIND_NAMES;
  protected readonly kindHints = KIND_HINTS;
  protected readonly kinds = Object.keys(KIND_NAMES) as (keyof typeof KIND_NAMES)[];
  protected readonly rarityNames = RARITY_NAMES;
  protected readonly limitNames = LIMIT_NAMES;
  protected readonly scopeNames = SCOPE_NAMES;
  protected readonly genders = Object.entries(GENDER_NAMES) as [Gender, string][];
  protected readonly teams = TEAMS;
  protected readonly general = GENERAL;
  protected readonly series = SERIES;
  protected readonly levels = LEVELS.map((level, n) => ({ n, weeks: weeksTo(n), title: level.title }));

  /** `null`: both. */
  protected readonly scope = signal<Scope | null>(null);
  protected readonly copied = signal(false);

  protected readonly groups = computed(() =>
    CATEGORIES.map((category) => ({
      category,
      items: this.state.all().filter((s) => s.a.category === category.id && (!this.scope() || s.a.scope === this.scope())),
    })).filter((group) => group.items.length > 0),
  );

  protected readonly numbers = computed(() => {
    const all = this.state.all();
    return [
      { value: all.length, label: 'Errungenschaften' },
      { value: all.filter((s) => s.a.scope === 'TEAM').length, label: 'pro Team' },
      { value: all.filter((s) => s.a.scope === 'CLUB').length, label: 'pro Verein' },
      { value: all.filter((s) => s.a.secret && s.a.rarity !== 'LOELI').length, label: 'geheim' },
      { value: all.filter((s) => s.a.rarity === 'LOELI').length, label: 'Löli' },
      { value: all.filter((s) => s.a.needs).length, label: 'brauchen Neues' },
    ];
  });

  /** How many achievements have a comment. */
  protected readonly commented = computed(
    () => Object.keys(this.state.comments()).filter((id) => id !== GENERAL && id !== SERIES).length,
  );

  protected readonly commentedText = computed(() => {
    const count = this.commented();
    if (count === 0) return 'Noch kein Kommentar zu einer Errungenschaft.';
    return count === 1 ? '1 Errungenschaft mit Kommentar.' : `${count} Errungenschaften mit Kommentar.`;
  });

  /** The choice as text, to hand on: looks, own names and titles, what is off, and what was written about each. */
  protected readonly summary = computed(() => {
    const comments = this.state.comments();
    const block = (title: string, key: string) => (comments[key] ? ['', title, ...quoted(comments[key])] : []);
    const titles = LEVELS.map((_, n) => ({ n, own: this.state.ownTitle(n).trim() })).filter((t) => t.own);
    return [
      ...block('Allgemein:', GENERAL).slice(1),
      ...block('Serie:', SERIES),
      ...(titles.length ? ['', 'Eigene Titel der Level:', ...titles.map((t) => `- Level ${t.n}: ${t.own}`)] : []),
      '',
      'Errungenschaften:',
      ...this.state.all().flatMap((s) => [this.line(s), ...(comments[s.a.id] ? quoted(comments[s.a.id]) : [])]),
    ].join('\n');
  });

  protected looksOf(a: Achievement): Look[] {
    return looks(a);
  }

  /** For whom the look and the name are picked: the team, or every team of its kind for what belongs to the club. */
  protected who(a: Achievement): string {
    if (a.scope === 'TEAM') return this.state.team().name;
    return this.state.audience() === 'JUNIOR' ? 'alle Juniorenteams' : 'alle aktiven Teams';
  }

  /** The stars with their thresholds. */
  protected stars(s: Shown): string {
    const steps = (s.a.stars ?? []).map((at, i) => `${'★'.repeat(i + 1)} ${at}`);
    return `${steps.join(' · ')} ${s.a.unit ?? ''}`;
  }

  protected write(id: string, event: Event): void {
    this.state.comment(id, (event.target as HTMLTextAreaElement).value);
  }

  protected rename(a: Achievement, event: Event): void {
    this.state.rename(a, this.state.team(), (event.target as HTMLInputElement).value);
  }

  protected retitle(level: number, event: Event): void {
    this.state.retitle(level, (event.target as HTMLInputElement).value);
  }

  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.summary());
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2500);
    } catch {
      // The text stands in the field below and can be marked by hand
    }
  }

  /**
   * «- id: name (aus)», or the name per team where the teams differ. Teams of a kind that agree stand together
   * («Aktive: …»); a «Löli» does not exist for juniors.
   */
  private line(s: Shown): string {
    const teams = TEAMS.filter((t) => t.audience === 'ACTIVE' || s.a.rarity !== 'LOELI');
    const names = teams.map((t) => this.state.nameIn(s.a, t));
    const active = names.filter((_, i) => teams[i].audience === 'ACTIVE');
    let text = teams.map((t, i) => `${t.name}: ${names[i]}`).join(' | ');
    if (names.every((n) => n === names[0])) text = names[0];
    else if (active.every((n) => n === active[0])) text = `Aktive: ${active[0]} | Junioren: ${names[names.length - 1]}`;
    return `- ${s.a.id}: ${text}${this.state.isOff(s.a.id) ? ' (aus)' : ''}`;
  }
}

function quoted(text: string): string[] {
  return text
    .trim()
    .split('\n')
    .map((line) => `  > ${line}`);
}
