import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  Audience,
  AUDIENCE_NAMES,
  CATEGORIES,
  Gender,
  GENDER_NAMES,
  KIND_HINTS,
  KIND_NAMES,
  LIMIT_NAMES,
  RARITY_NAMES,
  Scope,
  SCOPE_NAMES,
} from './catalogue';
import { GENERAL, PrototypeState, SERIES, Shown } from './demo';
import { Glyph } from './parts';
import { LEVELS, weeksTo } from './series';

/**
 * PROTOTYPE (throwaway): the overview for admins, `/prototyp/errungenschaften/katalog`. The levels of the series and
 * every achievement with how to get it, who switches it on, and what would have to be built first. The visitor
 * writes own names (per audience, with a form for women and one for men where they differ), switches achievements
 * off and comments; all of it can be copied as text.
 */
@Component({
  selector: 'app-achievements-catalogue',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Glyph],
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
  protected readonly audiences = Object.entries(AUDIENCE_NAMES) as [Audience, string][];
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

  /** The choice as text, to hand on: own names and titles, what is off, and what was written about each. */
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

  /** The stars with their thresholds, and their names where they have their own. */
  protected stars(s: Shown): string {
    const names = this.state.audience() === 'JUNIOR' ? (s.a.juniorStarNames ?? s.a.starNames) : s.a.starNames;
    const steps = (s.a.stars ?? []).map((at, i) => `${'★'.repeat(i + 1)} ${at}${names ? ` «${names[i]}»` : ''}`);
    return `${steps.join(' · ')} ${s.a.unit ?? ''}`;
  }

  protected write(id: string, event: Event): void {
    this.state.comment(id, (event.target as HTMLTextAreaElement).value);
  }

  protected rename(id: string, audience: Audience, event: Event): void {
    this.state.rename(id, audience, (event.target as HTMLInputElement).value);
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

  /** «- id: name for actives | Junioren: name (aus)»; the junior name only where it differs. */
  private line(s: Shown): string {
    const active = this.state.nameFor(s.a, 'ACTIVE');
    const junior = s.a.rarity === 'LOELI' ? active : this.state.nameFor(s.a, 'JUNIOR');
    const names = junior === active ? active : `${active} | Junioren: ${junior}`;
    return `- ${s.a.id}: ${names}${this.state.isOff(s.a.id) ? ' (aus)' : ''}`;
  }
}

function quoted(text: string): string[] {
  return text
    .trim()
    .split('\n')
    .map((line) => `  > ${line}`);
}
