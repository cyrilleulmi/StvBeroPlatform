-- The shelf of trophies has no decorations to place any more (ERR-65, E-242): its dearer looks bring their own.
-- What was paid for a decoration is back with the person: her points minus her purchases are what she can spend.
alter table mascot
    drop column deco_left,
    drop column deco_right;

delete from mascot_purchase
where item in ('CACTUS', 'FLOWER_POT', 'BOOKS', 'RUBBER_DUCK', 'TEAM_PHOTO', 'MATCH_BALL', 'LAVA_LAMP', 'BONSAI',
               'SNOW_GLOBE', 'GNOME');
