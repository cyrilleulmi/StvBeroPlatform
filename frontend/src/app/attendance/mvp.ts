import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { TeamMvp } from '../api/types';

/** How long the marks are kept before they are asked for again. */
const FRESH = 60_000;

/**
 * The MVP of the last match day of each team the person sees (ERR-44), to mark her in the lists of the team.
 * Empty while achievements are switched off or nobody was voted.
 */
@Injectable({ providedIn: 'root' })
export class MvpMarks {
  private readonly http = inject(HttpClient);
  private readonly marks = signal<TeamMvp[]>([]);
  private loaded = 0;

  /** Asks for the marks unless that was done a moment ago. */
  refresh(): void {
    if (Date.now() - this.loaded < FRESH) return;
    this.loaded = Date.now();
    firstValueFrom(this.http.get<TeamMvp[]>('/api/achievements/mvps')).then(
      (marks) => this.marks.set(marks),
      () => {
        // Not loaded is not fresh: the next list asks again (also what a sign-out gave up, E-262)
        this.loaded = 0;
        this.marks.set([]);
      },
    );
  }

  /** The person is the MVP of this team right now. */
  is(personId: string, teamId: string): boolean {
    return this.marks().some((m) => m.person.id === personId && m.teamId === teamId);
  }
}
