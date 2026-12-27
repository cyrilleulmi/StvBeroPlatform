import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { PersonMascot } from '../api/types';
import { Pictures } from '../core/pictures';

/** How long the mascots are kept before they are asked for again. */
const FRESH = 60_000;

/**
 * The mascot of everybody in a team who takes part (ERR-67), to show it beside the names in the lists. Empty while
 * achievements are switched off. Only what they wear: the drawings load with the component that shows them
 * (avatar.ts). What people picked instead of their mascot (ERR-81) is asked for with it.
 */
@Injectable({ providedIn: 'root' })
export class Mascots {
  private readonly http = inject(HttpClient);
  private readonly pictures = inject(Pictures);
  private readonly all = signal<ReadonlyMap<string, PersonMascot>>(new Map());
  private loaded = 0;

  /** Asks for the mascots unless that was done a moment ago. */
  refresh(): void {
    this.pictures.refresh();
    if (Date.now() - this.loaded < FRESH) return;
    this.loaded = Date.now();
    firstValueFrom(this.http.get<PersonMascot[]>('/api/achievements/mascots')).then(
      (mascots) => this.all.set(new Map(mascots.map((m) => [m.personId, m]))),
      () => {
        // Not loaded is not fresh: the next list asks again (also what a sign-out gave up, E-262)
        this.loaded = 0;
        this.all.set(new Map());
      },
    );
  }

  /** A mascot was dressed: the next list asks again. */
  forget(): void {
    this.loaded = 0;
    this.pictures.forget();
  }

  of(personId: string): PersonMascot | undefined {
    return this.all().get(personId);
  }

  /**
   * Whether the lists show pictures at all (ERR-81): achievements are switched on, or somebody has a photo. Then
   * everybody in a list has one, her initials if nothing else.
   */
  any(): boolean {
    return this.all().size > 0 || this.pictures.anyPhoto();
  }
}
