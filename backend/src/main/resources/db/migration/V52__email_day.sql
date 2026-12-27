-- E-mails handed to the mail server per day (UTC, as the provider counts), for the daily limit of the provider
-- (BEN-24, E-257): below a reserve no more reminders go out by e-mail.
create table email_day (
    day   date    primary key,
    sent  integer not null default 0
);
