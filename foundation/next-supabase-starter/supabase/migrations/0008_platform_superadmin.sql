-- Global platform administrator registry.
create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;
revoke all on public.platform_admins from anon, authenticated;

create or replace function public.is_platform_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid()));
$$;
revoke all on function public.is_platform_admin() from public, anon;
grant execute on function public.is_platform_admin() to authenticated;

create or replace function public.has_organization_permission(p_organization_id uuid, p_permission_key text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select
    exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid()))
    or exists (
      select 1 from public.organization_members m
      where m.organization_id = p_organization_id and m.user_id = (select auth.uid())
        and (m.role in ('owner','admin') or exists (
          select 1 from public.organization_role_permissions rp
          where rp.organization_id = m.organization_id and rp.role = m.role and rp.permission_key = p_permission_key
        ))
    );
$$;
revoke all on function public.has_organization_permission(uuid,text) from public;
grant execute on function public.has_organization_permission(uuid,text) to authenticated;

drop policy if exists customers_select_authorized on public.customers;
create policy customers_select_authorized on public.customers for select to authenticated
using (
  (public.is_organization_member(organization_id) and public.has_organization_permission(organization_id,'customers.read'))
  or linked_user_id = (select auth.uid())
  or (public.is_platform_admin() and public.is_organization_member(organization_id))
);

drop policy if exists customers_update_authorized on public.customers;
create policy customers_update_authorized on public.customers for update to authenticated
using ((public.has_organization_permission(organization_id,'customers.update') or linked_user_id = (select auth.uid())) and archived_at is null)
with check (public.has_organization_permission(organization_id,'customers.update') or linked_user_id = (select auth.uid()));

revoke update on public.customers from authenticated;
grant update (customer_type, first_name, last_name, company_name, email, phone, tax_id, address, notes, status, archived_at)
on public.customers to authenticated;
