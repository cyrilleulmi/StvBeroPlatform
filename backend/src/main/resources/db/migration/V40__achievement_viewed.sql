-- New achievements are highlighted until the person has looked at them (ERR-54, E-209). «seen_at» says that the
-- banner at the edge told of an award; «viewed_at» says that she has opened «Meine Errungenschaften» since. What
-- was told before this migration counts as looked at, so that nobody starts with everything marked as new twice.
alter table achievement_award add column viewed_at timestamptz;
update achievement_award set viewed_at = seen_at where seen_at is not null;

create index achievement_award_fresh on achievement_award (person_id) where viewed_at is null;
