-- Per-account revision prevents concurrent Admin changes from silently overwriting each other.
alter table public.factory_accounts add column if not exists account_version integer not null default 0 check(account_version>=0);
alter table public.factory_accounts drop constraint if exists factory_accounts_access_level_check;
alter table public.factory_accounts add constraint factory_accounts_access_level_check check(access_level in ('admin','head','operator','viewer'));
