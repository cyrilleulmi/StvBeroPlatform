-- Points are an account (ERR-36, E-252): every award keeps the points it gave when it was given, so changing the
-- points of an achievement or switching it off later does not change what a person has. The awards from before
-- get their points when the backend starts (AwardPoints), with the values of that moment.
alter table achievement_award add column points integer;
