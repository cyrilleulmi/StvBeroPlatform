-- TER-38 (E-204): from how many days before its start an event of the type OTHER («Anlass») shows on the start page.
-- null: always, as before.
alter table event add column start_page_days integer;
alter table event add constraint event_start_page_days check (start_page_days between 1 and 365);
