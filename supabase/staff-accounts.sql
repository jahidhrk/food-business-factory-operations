-- Staff account credentials are provisioned separately; no plaintext passwords belong in git.
begin;
create table if not exists public.factory_accounts (
 username text primary key check(username ~ '^[a-z0-9][a-z0-9._-]{1,59}$'),
 display_name text not null,
 department text not null check(department in ('admin','warehouse','production_low','production_high','qc','rd','engineering','laboratory','logistics')),
 access_level text not null check(access_level in ('admin','head','operator','viewer')),
 active boolean not null default true,
 password_hash text not null check(length(password_hash)=64),
 password_salt text not null check(length(password_salt)=32),
 password_iterations integer not null default 210000 check(password_iterations between 100000 and 1000000),
 created_at timestamptz not null default now(),
 check((department='admin')=(access_level='admin'))
);
alter table public.factory_accounts enable row level security;
revoke all on public.factory_accounts from public,anon,authenticated;
grant select,insert,update,delete on public.factory_accounts to service_role;
alter table public.factory_sessions add column if not exists username text references public.factory_accounts(username);
alter table public.factory_sessions drop constraint if exists factory_sessions_department_check;
alter table public.factory_sessions add constraint factory_sessions_department_check check(department in ('rd','admin','receiving','warehouse','planning','production','production_low','production_high','engineering','logistics','qc','laboratory','dispatch','management'));
commit;
