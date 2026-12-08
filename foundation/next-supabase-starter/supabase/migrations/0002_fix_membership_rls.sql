-- Fix membership RLS without recursive policy evaluation.
create or replace function public.is_organization_member(p_organization_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members m
    where m.organization_id = p_organization_id
      and m.user_id = p_user_id
  );
$$;

revoke all on function public.is_organization_member(uuid, uuid) from public;
grant execute on function public.is_organization_member(uuid, uuid) to authenticated;

drop policy if exists "organizations_select_members" on public.organizations;
create policy "organizations_select_members"
  on public.organizations for select
  to authenticated
  using (public.is_organization_member(id, (select auth.uid())));

drop policy if exists "members_select_same_org" on public.organization_members;
create policy "members_select_same_org"
  on public.organization_members for select
  to authenticated
  using (public.is_organization_member(organization_id, (select auth.uid())));
