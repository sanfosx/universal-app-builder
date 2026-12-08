-- Smoke tests read-only for the deployed customer RLS policies.
-- Run in Supabase SQL Editor. The final rows must both report passed=true.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '0c0f0cec-788d-4e18-a183-1e46e95070b5', true);
select 'platform_admin_can_read_demo' as test,
       count(*) = 9 as passed,
       count(*) as visible_rows
from public.customers c
join public.organizations o on o.id = c.organization_id
where o.slug = 'universal-app-builder-demo';
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select 'unrelated_user_cannot_read_demo' as test,
       count(*) = 0 as passed,
       count(*) as visible_rows
from public.customers c
join public.organizations o on o.id = c.organization_id
where o.slug = 'universal-app-builder-demo';
rollback;
