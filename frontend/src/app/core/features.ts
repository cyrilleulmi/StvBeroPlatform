/**
 * Switches for changes of a flow or of the look that can be rolled back: `true` is the new behaviour, `false` the
 * one before. Each flag names its decision.
 */
export const FEATURES = {
  /** A single event can end on a later day: field «Enddatum» in the event form (E-170). Off: start and end on one day. */
  multiDayEvents: true,
};
