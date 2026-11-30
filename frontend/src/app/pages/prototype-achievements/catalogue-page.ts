import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  CATEGORIES,
  KIND_HINTS,
  KIND_NAMES,
  POINTS,
  RANK_LADDERS,
  RANKS,
  Rarity,
  RARITY_NAMES,
  Scope,
  SCOPE_NAMES,
  STREAK_WEEK_POINTS,
} from './catalogue';
import { GENERAL, PrototypeState, Shown } from './demo';
import { Glyph } from './parts';

/**
 * PROTOTYPE (throwaway): the overview for admins, `/prototyp/errungenschaften/katalog`. Every rank and every
 * achievement with how to get it, who switches it on, and what would have to be built first. The visitor picks one
 * of three names for each, switches achievements off and writes a comment where there is more to say; the choice
 * shows in the design variants and can be copied as text, comments included.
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
  protected readonly ranks = RANKS;
  protected readonly ladders = RANK_LADDERS;
  protected readonly categories = CATEGORIES;
  protected readonly kindNames = KIND_NAMES;
  protected readonly kindHints = KIND_HINTS;
  protected readonly kinds = Object.keys(KIND_NAMES) as (keyof typeof KIND_NAMES)[];
  protected readonly rarityNames = RARITY_NAMES;
  protected readonly rarities = Object.keys(RARITY_NAMES) as Rarity[];
  protected readonly scopeNames = SCOPE_NAMES;
  protected readonly points = POINTS;
  protected readonly weekPoints = STREAK_WEEK_POINTS;
  protected readonly general = GENERAL;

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
      { value: all.filter((s) => s.a.secret).length, label: 'geheim' },
      { value: all.filter((s) => s.a.needs).length, label: 'brauchen Neues' },
    ];
  });

  /** How many achievements have a comment. */
  protected readonly commented = computed(
    () => Object.keys(this.state.comments()).filter((id) => id !== GENERAL).length,
  );

  protected readonly commentedText = computed(() => {
    const count = this.commented();
    if (count === 0) return 'Noch kein Kommentar zu einer Errungenschaft.';
    return count === 1 ? '1 Errungenschaft mit Kommentar.' : `${count} Errungenschaften mit Kommentar.`;
  });

  /** The choice as text, to hand on: the names, what is off, and under each achievement what was written about it. */
  protected readonly summary = computed(() => {
    const comments = this.state.comments();
    const quoted = (text: string) =>
      text
        .trim()
        .split('\n')
        .map((line) => `  > ${line}`);
    const general = comments[GENERAL];
    const lines = [
      `Ränge: Leiter «${RANK_LADDERS[this.state.ladder()]}» (${RANKS.map((r) => this.state.rankName(r)).join(' → ')})`,
      ...(general ? ['', 'Allgemein:', ...quoted(general)] : []),
      '',
      'Errungenschaften:',
      ...this.state.all().flatMap((s) => [
        `- ${s.a.id}: ${s.name}${this.state.isOff(s.a.id) ? ' (aus)' : ''}`,
        ...(comments[s.a.id] ? quoted(comments[s.a.id]) : []),
      ]),
    ];
    return lines.join('\n');
  });

  protected tiers(s: Shown): string {
    const names = s.a.tierNames;
    return (s.a.tiers ?? []).map((t, i) => (names ? `${t} (${names[i]})` : `${t}`)).join(' · ') + ` ${s.a.unit ?? ''}`;
  }

  protected write(id: string, event: Event): void {
    this.state.comment(id, (event.target as HTMLTextAreaElement).value);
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
}
