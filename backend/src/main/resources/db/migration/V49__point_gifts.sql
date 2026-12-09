-- Coaches give or take points by hand, to one member or to the whole team (ERR-86, E-253). Each row is what one
-- person got; a gift to the whole team is one row per member who takes part. The points are part of her account
-- (ERR-36, E-252). seen_at: the banner told her of it (ERR-51).
create table point_gift (
    id         uuid primary key,
    person_id  uuid         not null references person (id) on delete cascade,
    team_id    uuid         not null references team (id) on delete cascade,
    points     integer      not null,
    note       varchar(200),
    whole_team boolean      not null,
    given_by   uuid         references person (id) on delete set null,
    given_at   timestamptz  not null,
    seen_at    timestamptz,
    -- The order in which they were given, also within the same moment
    seq        bigint       generated always as identity,
    constraint point_gift_points check (points <> 0 and points between -1000 and 1000)
);

create index point_gift_person on point_gift (person_id, given_at desc);
