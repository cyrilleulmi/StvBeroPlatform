-- Coaches give and take back achievements by hand and excuse a missed week (ERR-73 to ERR-75, E-213).

-- An award given by hand names who gave it and may carry a note. An award that was taken back stays as a row, so
-- that the rules do not give it again for the same period; it no longer counts for anything.
alter table achievement_award
    add column given_by   uuid references person (id) on delete set null,
    add column note       varchar(200),
    add column revoked_at timestamptz,
    add column revoked_by uuid references person (id) on delete set null;

-- What the series of a person was before a week with a missed deadline changed it: what a coach gives back when
-- she excuses that week.
create table answer_series_miss (
    person_id  uuid    not null references person (id) on delete cascade,
    week       date    not null,
    level      integer not null,
    weeks      integer not null,
    total      integer not null,
    excused_at timestamptz,
    excused_by uuid references person (id) on delete set null,
    primary key (person_id, week)
);
