import type { CanDeactivateFn } from '@angular/router';
import type { ConfirmDialog } from './confirm-dialog';
import { TEXTS } from './texts';

/** A page that keeps changes until they are saved, e.g. the attendance check (PRS-03). */
export interface KeepsUnsavedChanges {
  /** `true` to leave right away; otherwise the page asks first. */
  canLeave(): boolean | Promise<boolean>;
}

/**
 * Leaving such a page in the app asks first, like the browser does when the tab is closed (E-153). Used as
 * `canDeactivate` of the route.
 */
export const unsavedChangesGuard: CanDeactivateFn<KeepsUnsavedChanges> = (page) => page.canLeave();

/** The question before leaving with unsaved changes, in the dialog of the page. */
export function askToLeave(
  dirty: boolean,
  dialog: ConfirmDialog | undefined,
): boolean | Promise<boolean> {
  if (!dirty || !dialog) return true;
  const t = TEXTS.unsavedChanges;
  return dialog.decide({ title: t.title, text: t.text, confirm: t.leave });
}
