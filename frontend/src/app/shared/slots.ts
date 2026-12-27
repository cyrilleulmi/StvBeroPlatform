import type { PersonMascot } from '../api/types';
import { slot } from './slot';

// The slots of the platform: what a page leaves to another frontend, and what the two exchange. Who fills them says
// `frontends/`.

/** The mascot of a person as it is dressed, small and still (ERR-67). Filled by the achievements. */
export const MASCOT = slot<{ mascot: PersonMascot; size: number }>('mascot');

/** The vote after a match day (ERR-40). Filled by the achievements. */
export const MATCH_DAY_VOTE = slot<{ eventId: string; teams: readonly { id: string }[] }>('match-day-vote');

/** Tells in the frame of the app that something was earned (ERR-51). Filled by the achievements. */
export const NEWS_HOST = slot<object>('news-host');

/** The links of a team to swiss unihockey (SUH-02). Filled by «swiss unihockey». */
export const SU_CONNECTION = slot<{ teamId: string; teamName: string }, { changed: void }>('su-connection');

/** The driver list of a match day (F-20). `version` counts up when the responses changed. Filled by the driver list. */
export const DRIVER_LIST = slot<
  { eventId: string; teamId: string | null; meId: string | null; canEditEvent: boolean; version: number },
  { changed: void }
>('driver-list');

/** The timeline of a match day (TML). `version` as above. Filled by the driver list. */
export const TIMELINE = slot<{ eventId: string; team: string; version: number }, { changed: void }>('timeline');

/** Whether a person can drive and how many places her car has (DRV-18). Filled by the driver list. */
export const MY_DRIVING = slot<{ personId: string }>('my-driving');
