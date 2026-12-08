-- Customers module: tenant-scoped customer directory with optional portal identity.
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  customer_type text not null default 'individual'
    check (customer_type in ('individual', 'company')),
  first_name text,
  last_name text,
  company_name text,
  email text,
  phone text,
  tax_id text,
  address text,
  notes text,
  status text not null default 'active'
    check (status in ('active', 'inactive', 'lead')),
  linked_user_id uuid references auth.users(id) on delete set null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint customers_name_required check (
    (customer_type = 'individual' and length(trim(coalesce(first_name, '') || ' ' || coalesce(last_name, ''))) > 0)
    or
    (customer_type = 'company' and length(trim(coalesce(company_name, ''))) > 0)
  ),
  constraint customers_email_format check (
    email is null or email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}$'
  )
);

create index customers_org_created_idx
  on public.customers (organization_id, created_at desc)
  where archived_at is null;
create index customers_org_status_idx
  on public.customers (organization_id, status)
  where archived_at is null;
create index customers_linked_user_idx
  on public.customers (linked_user_id)
  where linked_user_id is not null;

alter table public.customers enable row level security;
grant select, insert, update, delete on public.customers to authenticated;
revoke all on public.customers from anon;

create policy customers_select_authorized
  on public.customers for select to authenticated
  using (
    public.is_organization_member(organization_id)
    and archived_at is null
    and (
      public.has_organization_permission(organization_id, 'customers.read')
      or linked_user_id = (select auth.uid())
    )
  );

create policy customers_insert_authorized
  on public.customers for insert to authenticated
  with check (
    public.has_organization_permission(organization_id, 'customers.create')
    and created_by = (select auth.uid())
    and (linked_user_id is null or public.is_organization_member(organization_id))
  );

create policy customers_update_authorized
  on public.customers for update to authenticated
  using (
    public.has_organization_permission(organization_id, 'customers.update')
    and archived_at is null
  )
  with check (
    public.has_organization_permission(organization_id, 'customers.update')
  );

create policy customers_delete_authorized
  on public.customers for delete to authenticated
  using (public.has_organization_permission(organization_id, 'customers.delete'));
