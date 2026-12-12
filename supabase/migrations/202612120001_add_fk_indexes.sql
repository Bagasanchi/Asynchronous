-- Covering indexes for two foreign keys flagged by Supabase's performance advisor
-- (lint 0001_unindexed_foreign_keys). Tables are tiny, so a plain build is instant.
create index if not exists account_sessions_account_idx
  on asynchronous.account_sessions (account);

create index if not exists reminders_owner_idx
  on asynchronous.reminders (owner);
