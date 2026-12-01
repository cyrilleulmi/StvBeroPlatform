import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Mascot } from './mascot';
import { wornLook } from './mascot-levels';
import { Mascots } from './mascots';

/** The mascot of a person, small, beside her name (ERR-67). Nothing while it is not known. */
@Component({
  selector: 'app-achievement-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Mascot],
  template: `
    @if (mascot(); as m) {
      <app-achievement-mascot [size]="size()" [look]="look()" [level]="m.level" [decor]="true" [still]="true" />
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      line-height: 0;
      vertical-align: middle;
    }
  `,
})
export class Avatar {
  private readonly mascots = inject(Mascots);
  readonly personId = input.required<string>();
  readonly size = input(30);

  protected readonly mascot = computed(() => this.mascots.of(this.personId()));
  /** What she dressed it in and what it wears by itself; without both the level decides. */
  protected readonly look = computed(() => {
    const m = this.mascot();
    return m ? wornLook(m.outfit ?? null, m.forced ?? {}, m.level) : null;
  });
}
