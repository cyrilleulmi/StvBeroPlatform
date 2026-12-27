import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { Picture } from '../api/types';
import { initials } from '../core/format';
import { Pictures } from '../core/pictures';
import { Mascots } from './mascots';
import { photoUrl, shownPicture } from './picture';
import { SlotOutlet } from './slot';
import { MASCOT } from './slots';

/**
 * The picture of a person, small, beside her name (ERR-81): her mascot as it is dressed (ERR-67), the photo she
 * picked, or her initials, which she also has while there is no mascot of hers to show. The drawing of the mascot
 * belongs to the achievements and loads with them (slot `mascot`): until it is there, and if it cannot be loaded, the
 * initials stand in its place, at the same size.
 */
@Component({
  selector: 'app-achievement-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, SlotOutlet],
  host: { '[attr.data-picture]': 'kind()' },
  template: `
    @switch (kind()) {
      @case ('PHOTO') {
        <img class="photo" [src]="photo()" [width]="size()" [height]="size()" alt="" />
      }
      @case ('MASCOT') {
        @if (mascot(); as m) {
          <ng-container [appSlot]="slot" [appSlotInputs]="{ mascot: m, size: size() }" [appSlotFallback]="lettersTpl" />
        }
      }
      @default {
        <ng-container [ngTemplateOutlet]="lettersTpl" />
      }
    }
    <ng-template #lettersTpl>
      <span class="initials" [style.width.px]="size()" [style.height.px]="size()" [style.font-size.px]="size() * 0.4" aria-hidden="true">{{
        letters()
      }}</span>
    </ng-template>
  `,
  styles: `
    :host {
      display: inline-flex;
      line-height: 0;
      vertical-align: middle;
    }

    .photo {
      border-radius: 50%;
      object-fit: cover;
      background: var(--control-border);
    }

    .initials {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: 50%;
      background: var(--primary);
      color: var(--on-primary);
      font-family: var(--font-display);
      font-stretch: var(--display-stretch);
      font-weight: 700;
      letter-spacing: 0.02em;
      line-height: 1;
    }
  `,
})
export class Avatar {
  private readonly mascots = inject(Mascots);
  private readonly pictures = inject(Pictures);
  readonly person = input.required<{ id: string; firstName: string; lastName: string }>();
  readonly size = input(30);
  /** Shows this instead of what she picked: a choice she can make. Her mascot only if she has one to show. */
  readonly as = input<'MASCOT' | 'INITIALS' | null>(null);

  protected readonly mascot = computed(() => this.mascots.of(this.person().id));
  protected readonly kind = computed<Picture>(() => {
    const picked = this.pictures.of(this.person().id);
    const forced = this.as();
    return shownPicture(forced ? { picture: forced } : picked, !!this.mascot());
  });
  protected readonly photo = computed(() => photoUrl(this.person().id, this.pictures.of(this.person().id)?.photoVersion ?? 0));
  protected readonly letters = computed(() => initials(this.person()));
  protected readonly slot = MASCOT;
}
