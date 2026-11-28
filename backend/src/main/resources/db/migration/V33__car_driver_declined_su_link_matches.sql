-- A driver who answers «nicht dabei» keeps her car, flagged (E-143): since when, so that her passengers and the
-- coaches are told only once. Cleared when she answers anything else.
alter table car add column driver_declined_at timestamptz;
