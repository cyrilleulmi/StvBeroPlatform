/**
 * Switches for changes to a flow or a look users know, so that each can be rolled back on its own. Each
 * defaults to the new behaviour; `false` brings back the old one.
 */
export const FEATURES = {
  /**
   * E-152: changes to a published call-up are collected on the page and saved together with «Änderungen
   * speichern und mitteilen», after a confirmation naming who is added and who is removed. `false`: every tap
   * saves at once and notifies the player right away (as before; a draft always saves at once).
   */
  callUpSaveTogether: true,
};
