-- A beaten opponent counts per season (ERR-35, E-254): the first win of a season against an opponent gives one
-- gadget, the second another one, and the next season starts anew. The award keeps the season of its win, as the
-- year the season begins in (2026 for 2026/27); null for every other achievement.
alter table achievement_award add column season integer;

-- The wins from before: the season of their match ...
update achievement_award a set season = extract(year from s.start_date)
from match m join event e on e.id = m.event_id join season s on s.id = e.season_id
where a.achievement = 'BEATEN' and a.period = 'match:' || m.id;

-- ... and for what a coach gave by hand the season of the day it was given, else the current one.
update achievement_award a set season = extract(year from s.start_date)
from season s
where a.achievement = 'BEATEN' and a.season is null
  and (a.earned_at at time zone 'Europe/Zurich')::date between s.start_date and s.end_date;

update achievement_award a set season = extract(year from s.start_date)
from season s
where a.achievement = 'BEATEN' and a.season is null and s.is_current;
