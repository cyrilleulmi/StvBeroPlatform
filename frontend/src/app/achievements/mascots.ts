import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { PersonMascot } from '../api/types';

/** How long the mascots are kept before they are asked for again. */
const FRESH = 60_000;

/**
 * The mascot of everybody in a team (ERR-67), to show it beside the names in the lists. Empty while achievements
 * are switched off. Only what they wear: the drawings load with the component that shows them (avatar.ts).
 */
@Injectable({ providedIn: 'root' })
export class Mascots {
  private readonly http = inject(HttpClient);
  private readonly all = signal<ReadonlyMap<string, PersonMascot>>(new Map());
  private loaded = 0;

  /** Asks for the mascots unless that was done a moment ago. */
  refresh(): void {
    if (Date.now() - this.loaded < FRESH) return;
    this.loaded = Date.now();
    firstValueFrom(this.http.get<PersonMascot[]>('/api/achievements/mascots')).then(
      (mascots) => this.all.set(new Map(mascots.map((m) => [m.personId, m]))),
      () => this.all.set(new Map()),
    );
  }

  /** A mascot was dressed: the next list asks again. */
  forget(): void {
    this.loaded = 0;
  }

  of(personId: string): PersonMascot | undefined {
    return this.all().get(personId);
  }

  /** Whether there are mascots to show at all: achievements are switched on. */
  any(): boolean {
    return this.all().size > 0;
  }
}
