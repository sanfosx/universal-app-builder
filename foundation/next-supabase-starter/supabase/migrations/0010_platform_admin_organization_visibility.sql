drop policy if exists organizations_select_members on public.organizations;
create policy organizations_select_members on public.organizations for select to authenticated
using (
  public.is_platform_admin()
  or exists (select 1 from public.organization_members m where m.organization_id = id and m.user_id = (select auth.uid()))
);
