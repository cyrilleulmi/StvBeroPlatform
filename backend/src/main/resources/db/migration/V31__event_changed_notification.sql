-- Notification about an event at another place, or to those whose teams were taken out of it (BEN-07, E-140)
alter table notification drop constraint notification_type;
alter table notification add constraint notification_type check (type in ('REMINDER', 'LATE_CANCELLATION',
    'CALL_UP_PUBLISHED', 'CALL_UP_CHANGED', 'CALLED_UP_PLAYER_DECLINED', 'MATCH_CHANGED', 'EVENT_CANCELLED',
    'EVENT_RESCHEDULED', 'DRIVER_LIST_CHANGED', 'EVENT_GRANTED', 'EVENT_CHANGED'));
