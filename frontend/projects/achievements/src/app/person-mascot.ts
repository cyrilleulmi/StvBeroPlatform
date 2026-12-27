import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { PersonMascot } from '@stv/api/types';
import { Mascot } from './mascot';
import { wornLook } from './mascot-levels';

/** The mascot of a person beside her name (ERR-67), for the lists of every frontend (slot `mascot`): small and still. */
@Component({
  selector: 'app-person-mascot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Mascot],
  template: `<app-achievement-mascot [size]="size()" [look]="look()" [level]="mascot().level" [decor]="true" [still]="true" />`,
  styles: `
    :host {
      display: contents;
    }
  `,
})
export class PersonMascotDrawing {
  readonly mascot = input.required<PersonMascot>();
  readonly size = input.required<number>();
  /** What she dressed it in and what it wears by itself; without both the level decides. */
  protected readonly look = computed(() => {
    const m = this.mascot();
    return wornLook(m.outfit ?? null, m.forced ?? {}, m.level);
  });
}
