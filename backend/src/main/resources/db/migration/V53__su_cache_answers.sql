-- SUH-19 (E-276): «there is none» and failures are remembered too, so that they are not asked for again on every
-- page view.
--   payload null, loaded_at set: swiss unihockey answered that it has none (a forfeit has no report)
--   failed_at set: the last request did not get an answer; payload and loaded_at keep what was loaded before
alter table su_cache alter column payload drop not null;
alter table su_cache alter column loaded_at drop not null;
alter table su_cache add column failed_at timestamptz;

-- Table and match list are kept apart now (table:…, matches:…), so that each is asked for only when it can change.
delete from su_cache where cache_key like 'league:%';
