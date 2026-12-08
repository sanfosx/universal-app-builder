drop policy if exists customers_select_authorized on public.customers;
create policy customers_select_authorized on public.customers for select to authenticated
using (
  public.is_platform_admin()
  or (public.is_organization_member(organization_id) and public.has_organization_permission(organization_id,'customers.read'))
  or linked_user_id = (select auth.uid())
);
