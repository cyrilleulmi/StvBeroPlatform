-- Achievements are on unless an admin switches them off (ERR-01, E-248). Without a row they are on; the day they
-- began to count is written when they are first evaluated. A club that switched them off before keeps its row.
-- started_on is empty for a club that switched them off before they were ever used: switched on, it is that day.
alter table achievement_club alter column started_on drop not null;
