-- The mascot always holds a stick, has a fishy friend and its own animation (ERR-69 to ERR-71, E-211).
--
-- The stick is on one side of the picture; the other hand holds a gadget. So the two hands of V39 become one hand
-- and the side of the stick. The parts of the stick (blade, shaft with grip tape, what sits on its upper end), the
-- friend and the animation are places of their own.
alter table mascot
    add column hand       varchar(40),
    add column stick_side varchar(5) not null default 'RIGHT',
    add column blade      varchar(40),
    add column grip       varchar(40),
    add column topper     varchar(40),
    add column friend     varchar(40),
    add column animation  varchar(40),
    add constraint mascot_stick_side check (stick_side in ('LEFT', 'RIGHT'));

-- What was in the left hand stays; the stick takes the right one. The two sticks that were gadgets for a hand are
-- parts of the stick now, and the design of level 11 has a new name.
update mascot set hand = coalesce(left_hand, right_hand);
update mascot set hand = null where hand in ('STICK', 'GOLDEN_STICK');
update mascot set skin = 'SWISS' where skin = 'PINSTRIPE';

alter table mascot
    drop column left_hand,
    drop column right_hand;
