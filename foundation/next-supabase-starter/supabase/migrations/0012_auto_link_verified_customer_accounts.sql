create or replace function public.link_customer_to_verified_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_user_id uuid;
begin
  if new.email is null then new.linked_user_id := null; return new; end if;
  select u.id into v_user_id from auth.users u
  where lower(u.email) = lower(new.email) and u.email_confirmed_at is not null limit 1;
  if v_user_id is not null then new.linked_user_id := v_user_id; end if;
  return new;
end;
$$;
revoke all on function public.link_customer_to_verified_user() from public, anon, authenticated;
drop trigger if exists customers_link_verified_user on public.customers;
create trigger customers_link_verified_user before insert or update of email on public.customers
for each row execute function public.link_customer_to_verified_user();

drop policy if exists customers_insert_authorized on public.customers;
create policy customers_insert_authorized on public.customers for insert to authenticated
with check (public.has_organization_permission(organization_id,'customers.create') and created_by = (select auth.uid()));
