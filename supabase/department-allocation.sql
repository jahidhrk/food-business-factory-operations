-- Add R&D without changing workspace records or expiring current valid sessions.
begin;
alter table public.factory_sessions drop constraint if exists factory_sessions_department_check;
alter table public.factory_sessions add constraint factory_sessions_department_check
 check (department in ('rd','admin','receiving','warehouse','planning','production','qc','laboratory','dispatch','management'));
commit;
-- Legacy session department values remain allowed for compatibility; the API requires an active catalog role.
