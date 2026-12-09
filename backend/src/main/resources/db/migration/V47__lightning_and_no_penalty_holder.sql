-- «Blitzmerker» (ERR-23, E-250): an event created on its own knows when it was created. Events of a series, match
-- days loaded from swiss unihockey and every event from before stay without.
alter table event add column created_at timestamptz;

-- «Strafbank-Stammgast» is removed (E-251): the free interface of swiss unihockey names only the team of a
-- penalty. Whatever was given of it by hand goes, and so does its gadget «Sanduhr» (a purchase is not possible:
-- it was never in the shop).
delete from achievement_award where achievement = 'PENALTY_HOLDER';
delete from achievement_holder where achievement = 'PENALTY_HOLDER';
delete from achievement_setting where achievement = 'PENALTY_HOLDER';
delete from achievement_progress where achievement = 'PENALTY_HOLDER';
delete from achievement_reset where achievement = 'PENALTY_HOLDER';
update mascot set hand = null where hand = 'HOURGLASS';
delete from mascot_purchase where item = 'HOURGLASS';
