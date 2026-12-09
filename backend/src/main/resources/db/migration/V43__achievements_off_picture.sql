-- Switching achievements off per team and per person (ERR-78, ERR-79, E-228), and the picture of a person
-- (ERR-81, E-230).

-- A team that takes no part: nothing is awarded in it and nothing of it shows. What was chosen stays.
alter table team add column achievements_off boolean not null default false;

-- A person who takes no part: she sees nothing of the achievements, gets nothing, and nobody sees her mascot.
alter table person add column achievements_off boolean not null default false;

-- What stands beside her name: her mascot (while she takes part), her initials or a photo of her own.
alter table person add column picture varchar(10) not null default 'MASCOT';
alter table person add constraint person_picture check (picture in ('MASCOT', 'INITIALS', 'PHOTO'));

-- The photo of a person: a JPEG of 256 pixels the platform drew itself. changed_at tells the browsers when to ask
-- for it again.
create table person_photo (
    person_id  uuid primary key references person (id) on delete cascade,
    image      bytea       not null,
    changed_at timestamptz not null
);
