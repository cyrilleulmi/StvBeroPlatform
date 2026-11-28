import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { EventLocation } from '../api/types';
import { Icon } from '../core/icon';
import { TEXTS } from '../core/texts';

/**
 * The place of an event at the top of the event page, right under the time bar, as on the cards (AUF-10, AUF-11,
 * E-181): name, address and the link to Google Maps where there is one. «Angaben» keep it too, next to the meeting
 * point and the notes.
 */
@Component({
  selector: 'app-event-place',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    @if (location(); as l) {
      <p class="place" data-testid="event-place">
        <app-icon name="map-pin" [size]="16" />
        <span>
          {{ l.name }}{{ l.address ? ', ' + l.address : '' }}
          @if (l.mapsUrl) {
            · <a [href]="l.mapsUrl" target="_blank" rel="noopener" data-testid="event-place-map">{{ texts.openMap }}</a>
          }
        </span>
      </p>
    }
  `,
  styles: `
    .place {
      display: flex;
      align-items: baseline;
      gap: 6px;
      margin: 4px 0 0;
      font-size: 15px;
      font-weight: 500;
      overflow-wrap: anywhere;
    }
    app-icon {
      flex: none;
      align-self: center;
    }
  `,
})
export class EventPlace {
  protected readonly texts = TEXTS.events;
  readonly location = input<EventLocation | null | undefined>(null);
}
