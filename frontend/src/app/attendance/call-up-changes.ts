import type { CallUp, PersonSummary } from '../api/types';

/**
 * Changes to a published call-up that are not saved yet (E-152): per player whether she shall be called up.
 * Only players whose wish differs from what is stored are in it.
 */
export type PendingCallUp = Readonly<Record<string, boolean>>;

/** The wish for one player; a wish equal to what is stored is no change and drops out. */
export function withWish(
  pending: PendingCallUp,
  personId: string,
  stored: boolean,
  wanted: boolean,
): PendingCallUp {
  const next = { ...pending };
  if (wanted === stored) {
    delete next[personId];
  } else {
    next[personId] = wanted;
  }
  return next;
}

/** Whether the page shows the player as called up: her wish, otherwise what is stored. */
export function shownCalledUp(pending: PendingCallUp, personId: string, stored: boolean): boolean {
  return pending[personId] ?? stored;
}

/** The request of `POST …/call-up/change` (E-151). */
export function changeOf(pending: PendingCallUp): { add: string[]; remove: string[] } {
  const ids = Object.keys(pending);
  return { add: ids.filter((id) => pending[id]), remove: ids.filter((id) => !pending[id]) };
}

/** Names of the players to add and to remove, in the order of the selection, each once. */
export function changedNames(
  callUp: CallUp,
  pending: PendingCallUp,
): { added: string[]; removed: string[] } {
  const persons = new Map<string, PersonSummary>();
  callUp.groups.flatMap((g) => g.entries).forEach((e) => persons.set(e.person.id, e.person));
  const added: string[] = [];
  const removed: string[] = [];
  persons.forEach((p, id) => {
    if (pending[id] === undefined) return;
    (pending[id] ? added : removed).push(`${p.firstName} ${p.lastName}`);
  });
  return { added, removed };
}

/** Number of called-up players with the changes. */
export function countWith(callUp: CallUp, pending: PendingCallUp): number {
  const { add, remove } = changeOf(pending);
  return (callUp.calledUpCount ?? 0) + add.length - remove.length;
}
