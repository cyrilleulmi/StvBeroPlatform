-- A driver who answers «nicht dabei» keeps her car, flagged (E-143): since when, so that her passengers and the
-- coaches are told only once. Cleared when she answers anything else.
alter table car add column driver_declined_at timestamptz;

-- How many matches a link of swiss unihockey delivered at its last successful sync (SUH-09): a link that delivered
-- matches and suddenly delivers none gave an unexpected answer, which must not mark every match as missing.
alter table su_link add column last_sync_matches integer;
