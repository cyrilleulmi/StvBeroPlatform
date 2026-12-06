-- Coaches give, remove and reset any achievement (ERR-83, ERR-84, E-237).

-- A challenge trophy a coach handed over by hand stays with her until a coach removes it (given_by). One a coach
-- removed from who leads stays as a row while she leads, so that the rules do not hand it straight back; it no
-- longer counts as held (revoked_at).
alter table achievement_holder
    add column given_by   uuid references person (id) on delete set null,
    add column revoked_at timestamptz;

-- An achievement that counts and was reset for a person: what was counted until then (base) no longer counts
-- towards its stars. team_id is null for what belongs to the club.
create table achievement_reset (
    person_id   uuid        not null references person (id) on delete cascade,
    team_id     uuid references team (id) on delete cascade,
    achievement varchar(40) not null,
    base        integer     not null,
    reset_at    timestamptz not null,
    reset_by    uuid references person (id) on delete set null
);

create unique index achievement_reset_one on achievement_reset
    (person_id, coalesce(team_id, '00000000-0000-0000-0000-000000000000'::uuid), achievement);
