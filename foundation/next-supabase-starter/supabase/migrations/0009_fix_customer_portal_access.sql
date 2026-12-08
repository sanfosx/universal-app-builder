create or replace function public.guard_customer_update()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.organization_id is distinct from old.organization_id or new.created_by is distinct from old.created_by then
    raise exception 'Customer tenant and creator are immutable' using errcode = '42501';
  end if;
  new.updated_at := now();
  if old.linked_user_id = (select auth.uid()) and not public.has_organization_permission(old.organization_id,'customers.update') then
    if new.customer_type is distinct from old.customer_type
      or new.company_name is distinct from old.company_name
      or new.tax_id is distinct from old.tax_id
      or new.notes is distinct from old.notes
      or new.status is distinct from old.status
      or new.linked_user_id is distinct from old.linked_user_id
      or new.archived_at is distinct from old.archived_at then
      raise exception 'Customer self-service can only change contact details' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.guard_customer_update() from public, anon, authenticated;

drop policy if exists customers_select_authorized on public.customers;
create policy customers_select_authorized on public.customers for select to authenticated
using (
  (public.is_organization_member(organization_id) and public.has_organization_permission(organization_id,'customers.read'))
  or linked_user_id = (select auth.uid())
  or (public.is_platform_admin() and public.is_organization_member(organization_id))
);
