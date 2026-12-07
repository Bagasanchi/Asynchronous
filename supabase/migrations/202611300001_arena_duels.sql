begin;
alter table asynchronous.matches drop constraint matches_mode_check;
alter table asynchronous.matches add constraint matches_mode_check check (mode in ('duo','solo','duel'));
commit;
