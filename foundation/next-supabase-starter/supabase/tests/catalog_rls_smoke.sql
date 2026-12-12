-- Smoke tests for the seeded Universal App Builder demo tenant.
-- Run in Supabase SQL Editor as postgres. The transaction rolls back all changes.
begin;

select set_config('test.org_id', (select id::text from public.organizations where slug = 'universal-app-builder-demo'), true);
select set_config(
  'request.jwt.claim.sub',
  (select id::text from auth.users where email = 'sanfosx@gmail.com' limit 1),
  true
);
set local role authenticated;

do $$
declare
  v_org uuid;
  v_count integer;
begin
  v_org := current_setting('test.org_id')::uuid;
  if v_org is null then raise exception 'Demo organization not found'; end if;

  select count(*) into v_count from public.products where organization_id = v_org;
  if v_count <> 3 then raise exception 'Owner product visibility expected 3, got %', v_count; end if;

  select count(*) into v_count from public.services where organization_id = v_org;
  if v_count <> 3 then raise exception 'Owner service visibility expected 3, got %', v_count; end if;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

do $$
declare
  v_org uuid;
  v_count integer;
begin
  v_org := current_setting('test.org_id')::uuid;
  select count(*) into v_count from public.products where organization_id = v_org;
  if v_count <> 2 then raise exception 'External user should only see 2 public products, got %', v_count; end if;

  select count(*) into v_count from public.products
    where organization_id = v_org and is_published = false;
  if v_count <> 0 then raise exception 'External user can see an unpublished product'; end if;

  select count(*) into v_count from public.services where organization_id = v_org;
  if v_count <> 2 then raise exception 'External user should only see 2 public services, got %', v_count; end if;

  select count(*) into v_count from public.services
    where organization_id = v_org and is_published = false;
  if v_count <> 0 then raise exception 'External user can see an unpublished service'; end if;
end;
$$;

set local role anon;

do $$
declare
  v_org uuid;
  v_count integer;
begin
  select id into v_org from public.organizations where slug = 'universal-app-builder-demo';
  if v_org is null then raise exception 'Public catalog organization is not visible'; end if;

  select count(*) into v_count from public.products where organization_id = v_org;
  if v_count <> 2 then raise exception 'Anon product catalog expected 2 published products, got %', v_count; end if;

  select count(*) into v_count from public.services where organization_id = v_org;
  if v_count <> 2 then raise exception 'Anon service catalog expected 2 published services, got %', v_count; end if;

  if has_column_privilege('anon', 'public.products', 'cost', 'SELECT')
     or has_column_privilege('anon', 'public.products', 'created_by', 'SELECT')
     or has_column_privilege('anon', 'public.services', 'cost', 'SELECT')
     or has_column_privilege('anon', 'public.services', 'created_by', 'SELECT') then
    raise exception 'Anonymous role has access to internal catalog columns';
  end if;

  if to_regprocedure('public.has_public_products_catalog(uuid)') is not null
     or to_regprocedure('public.has_public_services_catalog(uuid)') is not null then
    raise exception 'Internal public-catalog helper remains in exposed public schema';
  end if;
end;
$$;

rollback;
