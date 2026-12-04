-- The mascot of a person, its gadgets and her shelf of trophies (ERR-60 to ERR-66, E-207, E-208).
--
-- Also since E-207: team.junior (V38) only picks the tamer default looks; a «Löli» is no longer locked for a
-- junior team, its coaches decide (ERR-04). The points of a person are worked out from achievement_award and need
-- no table (ERR-36).

-- What a person dressed the mascot in, and how she arranged the shelf of trophies (its board, a decoration at each
-- end). While «automatic» the mascot wears what belongs to her level of the series. The design of the MVP is not
-- stored: the mascot wears it while she is the MVP of the last match day (ERR-66).
create table mascot (
    person_id  uuid primary key references person (id) on delete cascade,
    automatic  boolean not null default true,
    skin       varchar(40),
    background varchar(40),
    hat        varchar(40),
    glasses    varchar(40),
    neck       varchar(40),
    left_hand  varchar(40),
    right_hand varchar(40),
    shelf_board varchar(40),
    deco_left  varchar(40),
    deco_right varchar(40)
);

-- What a person bought in the shop, with the price she paid: her points minus these are what she can still spend.
create table mascot_purchase (
    person_id uuid        not null references person (id) on delete cascade,
    item      varchar(40) not null,
    price     integer     not null,
    bought_at timestamptz not null,
    primary key (person_id, item),
    constraint mascot_purchase_price check (price >= 0)
);
