-- Use a SECURITY DEFINER helper to avoid recursive RLS evaluation.
-- The helper only evaluates the currently authenticated user, preventing
-- callers from probing membership for arbitrary user IDs.
create or replace function public.is_organization_member(p_organization_id uuid)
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
      and m.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_organization_member(uuid) from public;
grant execute on function public.is_organization_member(uuid) to authenticated;

drop policy if exists "organizations_select_members" on public.organizations;
create policy "organizations_select_members"
  on public.organizations for select
  to authenticated
  using (public.is_organization_member(id));

drop policy if exists "members_select_same_org" on public.organization_members;
create policy "members_select_same_org"
  on public.organization_members for select
  to authenticated
  using (public.is_organization_member(organization_id));
