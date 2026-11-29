-- «vielleicht» for the pre-training (ANM-14, E-191): a person who is «dabei» at the practice can be «vielleicht» at
-- the pre-training, and a person who is «vielleicht» at the practice can be «nicht dabei» at the pre-training.
alter table response drop constraint response_pre_training_status;
alter table response add constraint response_pre_training_status
    check (pre_training_status is null or pre_training_status in ('ATTENDING', 'DECLINED', 'MAYBE'));
