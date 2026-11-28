-- An imported match day whose matches all moved to other, already existing match days (E-142, SUH-04, SUH-06):
-- it keeps its responses and call-up, shows where the matches went and counts as a warning until a coach removes
-- or cancels it. Set by the sync; it only applies while the match day has no matches.
alter table event add column su_matches_moved_to uuid references event (id) on delete set null;
