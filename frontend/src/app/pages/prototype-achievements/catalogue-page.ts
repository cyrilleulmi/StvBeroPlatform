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
import { PrototypeState, Shown } from './demo';
import { Glyph } from './parts';

/**
 * PROTOTYPE (throwaway): the overview for admins, `/prototyp/errungenschaften/katalog`. Every rank and every
 * achievement with how to get it, who switches it on, and what would have to be built first. The visitor picks one
 * of three names for each and switches achievements off; the choice shows in the design variants and can be copied
 * as text.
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

  /** The choice as text, to hand on. */
  protected readonly summary = computed(() => {
    const all = this.state.all();
    const lines = [
      `Ränge: Leiter «${RANK_LADDERS[this.state.ladder()]}» (${RANKS.map((r) => this.state.rankName(r)).join(' → ')})`,
      '',
      'Namen:',
      ...all.map((s) => `- ${s.a.id}: ${s.name}${this.state.isOff(s.a.id) ? ' (aus)' : ''}`),
    ];
    return lines.join('\n');
  });

  protected tiers(s: Shown): string {
    const names = s.a.tierNames;
    return (s.a.tiers ?? []).map((t, i) => (names ? `${t} (${names[i]})` : `${t}`)).join(' · ') + ` ${s.a.unit ?? ''}`;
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
