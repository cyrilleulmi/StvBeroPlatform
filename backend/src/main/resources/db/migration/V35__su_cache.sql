-- SUH-17 · Team comparison with data from swiss unihockey

-- What swiss unihockey delivered for the team comparison: the match list of an opponent, the report of a
-- finished match, the earlier matches between two teams, the earlier seasons of a team. Loaded when someone
-- opens a comparison and kept, so that the free interface is asked as rarely as possible. The key names what
-- it is («matches:<team>:<season>», «report:<match>», «encounters:<match>», «history:<team>»), the payload is
-- JSON as read from the interface. Only read by key, never queried.
create table su_cache (
    cache_key  varchar(100) primary key,
    payload    text not null,
    loaded_at  timestamptz not null
);
