-- Smoke tests read-only for customer row-level security.
-- Run in Supabase SQL Editor as the database owner.
begin;
select set_config('request.jwt.claim.sub', (select user_id::text from public.platform_admins order by created_at limit 1), true);
set local role authenticated;
select 'platform_admin_can_read_demo' as test,
       count(*) = 9 as passed,
       count(*) as visible_rows
from public.customers c
join public.organizations o on o.id = c.organization_id
where o.slug = 'universal-app-builder-demo';
rollback;

begin;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
set local role authenticated;
select 'unrelated_user_cannot_read_demo' as test,
       count(*) = 0 as passed,
       count(*) as visible_rows
from public.customers c
join public.organizations o on o.id = c.organization_id
where o.slug = 'universal-app-builder-demo';
rollback;
