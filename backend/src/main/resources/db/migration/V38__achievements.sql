-- Achievements (ERR, E-206): the series of answering on time, the awards, the settings per team and per kind of
-- team, the vote after a match day and the titles for beaten opponents.

-- A junior team gets the tamer looks by default and never a «Löli» (ERR-04).
alter table team add column junior boolean not null default false;

-- «On time» is the first answer, not the last change (ERR-10). Rows without a value count from changed_at.
alter table response add column first_answered_at timestamptz;
update response set first_answered_at = changed_at;

-- Whether the club uses achievements, and the day they were first switched on: nothing before it counts
-- (ERR-01, ERR-06). One row at most; without one they are off.
create table achievement_club (
    only_row   boolean primary key default true,
    enabled    boolean not null,
    started_on date    not null,
    constraint achievement_club_one check (only_row)
);

-- What a team (team_id) or the club for a kind of team (audience) changed: off or on, the look, an own name.
create table achievement_setting (
    id          uuid primary key,
    team_id     uuid references team (id) on delete cascade,
    audience    varchar(10),
    achievement varchar(40) not null,
    enabled     boolean     not null,
    look        integer     not null default 0,
    name        varchar(60),
    constraint achievement_setting_owner check ((team_id is null) <> (audience is null)),
    constraint achievement_setting_audience check (audience is null or audience in ('ACTIVE', 'JUNIOR')),
    constraint achievement_setting_look check (look >= 0)
);

create unique index achievement_setting_team on achievement_setting (team_id, achievement) where team_id is not null;
create unique index achievement_setting_club on achievement_setting (audience, achievement) where audience is not null;

-- One award. «period» says for what it was given (a week, a month, an event, a match), so that the same thing is
-- never given twice. team_id is null for what belongs to the club. The series tells its level changes here too
-- (achievement SERIES_UP, SERIES_DOWN with the level).
create table achievement_award (
    id          uuid primary key,
    person_id   uuid         not null references person (id) on delete cascade,
    team_id     uuid references team (id) on delete cascade,
    achievement varchar(40)  not null,
    period      varchar(100) not null,
    subject     varchar(120),
    level       integer,
    earned_at   timestamptz  not null,
    seen_at     timestamptz
);

create unique index achievement_award_once on achievement_award
    (person_id, coalesce(team_id, '00000000-0000-0000-0000-000000000000'::uuid), achievement, period);
create index achievement_award_unseen on achievement_award (person_id) where seen_at is null;

-- What counts towards the stars of an achievement, per season (ERR-21).
create table achievement_progress (
    person_id   uuid        not null references person (id) on delete cascade,
    team_id     uuid        not null references team (id) on delete cascade,
    achievement varchar(40) not null,
    season_id   uuid        not null references season (id) on delete cascade,
    value       integer     not null,
    primary key (person_id, team_id, achievement, season_id)
);

-- Who holds or held a challenge trophy (ERR-22). until_at is null while she holds it.
create table achievement_holder (
    id          uuid primary key,
    team_id     uuid        not null references team (id) on delete cascade,
    achievement varchar(40) not null,
    person_id   uuid        not null references person (id) on delete cascade,
    value       integer     not null,
    since_at    timestamptz not null,
    until_at    timestamptz
);

create index achievement_holder_team on achievement_holder (team_id, achievement, until_at);
create unique index achievement_holder_now on achievement_holder (team_id, achievement, person_id)
    where until_at is null;

-- The series of answering on time (ERR-10 to ERR-14).
create table answer_series (
    person_id  uuid primary key references person (id) on delete cascade,
    level      integer not null default 0,
    weeks      integer not null default 0,
    best       integer not null default 0,
    total      integer not null default 0,
    counted_to date    not null
);

-- Every answer a person gives herself, for what depends on the moment (ERR-31).
create table answer_log (
    id          uuid primary key,
    person_id   uuid        not null references person (id) on delete cascade,
    event_id    uuid        not null references event (id) on delete cascade,
    status      varchar(20) not null,
    answered_at timestamptz not null
);

create index answer_log_person on answer_log (person_id, answered_at);

-- The vote after a match day (ERR-40 to ERR-45): one MVP and up to three tokens per voter.
create table match_day_vote (
    event_id uuid        not null references event (id) on delete cascade,
    voter_id uuid        not null references person (id) on delete cascade,
    mvp_id   uuid references person (id) on delete cascade,
    voted_at timestamptz not null,
    primary key (event_id, voter_id)
);

create table match_day_token (
    event_id    uuid        not null,
    voter_id    uuid        not null,
    receiver_id uuid        not null references person (id) on delete cascade,
    token       varchar(40) not null,
    primary key (event_id, voter_id, receiver_id),
    foreign key (event_id, voter_id) references match_day_vote (event_id, voter_id) on delete cascade
);

-- The name a team gives the achievement for beating an opponent (ERR-35). Without one it is «<Gegner> besiegt».
create table opponent_title (
    team_id  uuid         not null references team (id) on delete cascade,
    opponent varchar(120) not null,
    title    varchar(60)  not null,
    primary key (team_id, opponent)
);
