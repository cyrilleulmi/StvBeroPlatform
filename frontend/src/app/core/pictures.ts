import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { PersonPicture } from '../api/types';

/** How long the pictures are kept before they are asked for again. */
const FRESH = 60_000;

/**
 * What people picked as their picture (ERR-81), for everybody who picked something else than her mascot: her
 * initials or a photo. The lists show it beside the names.
 */
@Injectable({ providedIn: 'root' })
export class Pictures {
  private readonly http = inject(HttpClient);
  private readonly all = signal<ReadonlyMap<string, PersonPicture>>(new Map());
  private loaded = 0;

  /** Asks for the pictures unless that was done a moment ago. */
  refresh(): void {
    if (Date.now() - this.loaded < FRESH) return;
    this.loaded = Date.now();
    firstValueFrom(this.http.get<PersonPicture[]>('/api/pictures')).then(
      (pictures) => this.all.set(new Map(pictures.map((p) => [p.personId, p]))),
      () => {
        // Not loaded is not fresh: the next list asks again (also what a sign-out gave up, E-262)
        this.loaded = 0;
        this.all.set(new Map());
      },
    );
  }

  /** A picture was picked: the next list asks again. */
  forget(): void {
    this.loaded = 0;
  }

  of(personId: string): PersonPicture | undefined {
    return this.all().get(personId);
  }

  /** Somebody has a photo: pictures show also while achievements are switched off. */
  anyPhoto(): boolean {
    for (const picture of this.all().values()) {
      if (picture.picture === 'PHOTO') return true;
    }
    return false;
  }
}
