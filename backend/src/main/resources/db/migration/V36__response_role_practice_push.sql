-- ANM-33 (E-199): who plays and coaches in a practice says whether she comes as a player or as a coach. Only with
-- «dabei»; null: as before (a player who is «dabei» counts as a player).
alter table response add column attending_as varchar(10);
alter table response add constraint response_attending_as check (attending_as in ('PLAYER', 'COACH'));
alter table response add constraint response_attending_as_only_attending
    check (attending_as is null or status = 'ATTENDING');

-- BEN-23 (E-199): push for the late cancellations of a practice, off by default. null: the default. A row may now
-- hold only this choice, so e-mail can be null as well (null: the default of DeliveryRules#emailOn).
alter table notification_preference alter column email drop not null;
alter table notification_preference add column practice_push boolean;
