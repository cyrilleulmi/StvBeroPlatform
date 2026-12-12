-- Login with a code by e-mail (LGN, E-254, closes O-01). V51 because V50 is taken by a parallel branch.

-- An account is created at the first login (LGN-06). Whoever has no account with a first login has never signed in
-- (LGN-10): coaches see that on the team page.
alter table account add column first_signed_in_at timestamptz;
alter table account add column last_signed_in_at timestamptz;

-- Sessions: only the SHA-256 of the token is stored (LGN-08), and they expire (LGN-09).
alter table session rename column token to token_hash;
update session set token_hash = encode(sha256(convert_to(token_hash, 'UTF8')), 'hex');
alter table session add column last_used_at timestamptz;
update session set last_used_at = created_at;
alter table session alter column last_used_at set not null;

update account a set first_signed_in_at = s.first, last_signed_in_at = s.last
from (select account_id, min(created_at) as first, max(created_at) as last from session group by account_id) s
where s.account_id = a.id;

-- Codes sent by e-mail (LGN-02). Only the hash of the code is stored. A row is also written for an address nobody
-- has, without an e-mail, so the limits apply the same to every address (LGN-04).
create table login_code (
    id          uuid primary key,
    email       varchar(254) not null,
    code_hash   varchar(64)  not null,
    created_at  timestamptz  not null,
    expires_at  timestamptz  not null,
    attempts    integer      not null default 0,
    used_at     timestamptz,
    replaced    boolean      not null default false
);
create index login_code_email on login_code (email, created_at);

create index person_email_lower on person (lower(trim(email)));
