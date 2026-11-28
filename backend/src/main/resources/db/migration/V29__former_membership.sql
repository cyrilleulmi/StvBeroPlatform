-- What a team membership had when the person was taken out of the team or stopped being a player (E-131): the day
-- she joined (statistics, STA-07) and her line (LIN-01). Put back into the same team in the same season, she gets
-- both back. One row per person, team and season; the row goes away when it is used.
create table former_membership (
    person_id uuid not null references person (id) on delete cascade,
    team_id   uuid not null,
    season_id uuid not null,
    joined_on date not null,
    group_id  uuid references line_group (id) on delete set null,
    primary key (person_id, team_id, season_id),
    constraint former_membership_team_season foreign key (team_id, season_id)
        references team_season (team_id, season_id) on delete cascade
);
