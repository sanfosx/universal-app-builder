-- Tenant ownership fields are immutable and updated_at is database-managed.
create or replace function public.guard_customer_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.organization_id is distinct from old.organization_id
     or new.created_by is distinct from old.created_by then
    raise exception 'Customer tenant and creator are immutable'
      using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.guard_customer_update() from public, anon, authenticated;

drop trigger if exists customers_guard_update on public.customers;
create trigger customers_guard_update
  before update on public.customers
  for each row execute function public.guard_customer_update();

drop policy if exists customers_update_authorized on public.customers;
create policy customers_update_authorized
  on public.customers for update to authenticated
  using (
    public.has_organization_permission(organization_id, 'customers.update')
    and archived_at is null
  )
  with check (public.has_organization_permission(organization_id, 'customers.update'));
