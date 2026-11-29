/**
 * Switches for changes of a flow or a look that users know, so that each can be rolled back on its own. `true` is
 * the new behaviour; `false` brings back the old one. Remove a switch once its behaviour is settled.
 */
export const FEATURES = {
  /** E-131: «Entfernen» on the team page asks before taking a person out of the team (old: at once). */
  confirmTakeOut: true,
  /** E-136: «Zur aktuellen Saison machen» asks first and names the consequences (old: at once). */
  confirmActivateSeason: true,
  /** E-134: creating a person with the name or e-mail of someone who exists asks first (old: created at once). */
  duplicateCheck: true,
  /**
   * E-152: changes to a published call-up are collected on the page and saved together with «Änderungen
   * speichern und mitteilen», after a confirmation naming who is added and who is removed. `false`: every tap
   * saves at once and notifies the player right away (as before; a draft always saves at once).
   */
  callUpSaveTogether: true,
  /** E-170: a single event can end on a later day: field «Enddatum» in the event form (old: start and end on one day). */
  multiDayEvents: true,
} as const;
