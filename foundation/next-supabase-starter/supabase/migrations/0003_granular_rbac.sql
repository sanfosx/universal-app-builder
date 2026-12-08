-- RBAC granular por organización.
-- Owner y admin tienen acceso total; staff/customer reciben permisos explícitos.
-- Las escrituras de permisos se realizan mediante RPC, nunca desde el cliente directo.

create table if not exists public.organization_role_permissions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  role text not null check (role in ('staff', 'customer')),
  permission_key text not null check (permission_key ~ '^[a-z][a-z0-9_-]*\.[a-z][a-z0-9_-]*$'),
  created_at timestamptz not null default now(),
  unique (organization_id, role, permission_key)
);

create index if not exists organization_role_permissions_lookup_idx
  on public.organization_role_permissions(organization_id, role, permission_key);

alter table public.organization_role_permissions enable row level security;

create policy "role_permissions_select_members"
  on public.organization_role_permissions for select
  to authenticated
  using (public.is_organization_member(organization_id));

grant select on public.organization_role_permissions to authenticated;
revoke insert, update, delete on public.organization_role_permissions from anon, authenticated;

create or replace function public.has_organization_permission(
  p_organization_id uuid,
  p_permission_key text
)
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
      and (
        m.role in ('owner', 'admin')
        or exists (
          select 1
          from public.organization_role_permissions rp
          where rp.organization_id = m.organization_id
            and rp.role = m.role
            and rp.permission_key = p_permission_key
        )
      )
  );
$$;

revoke all on function public.has_organization_permission(uuid, text) from public;
grant execute on function public.has_organization_permission(uuid, text) to authenticated;

create or replace function public.set_organization_role_permission(
  p_organization_id uuid,
  p_role text,
  p_permission_key text,
  p_enabled boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_role text;
begin
  select m.role into v_actor_role
  from public.organization_members m
  where m.organization_id = p_organization_id
    and m.user_id = (select auth.uid());

  if v_actor_role is null or v_actor_role not in ('owner', 'admin') then
    raise exception 'Insufficient permissions' using errcode = '42501';
  end if;

  if p_role is null or p_role not in ('staff', 'customer')
     or p_permission_key is null
     or p_permission_key !~ '^[a-z][a-z0-9_-]*\.[a-z][a-z0-9_-]*$' then
    raise exception 'Invalid role or permission key' using errcode = '22023';
  end if;

  if p_enabled then
    insert into public.organization_role_permissions(
      organization_id, role, permission_key
    )
    values (p_organization_id, p_role, p_permission_key)
    on conflict (organization_id, role, permission_key) do nothing;
  else
    delete from public.organization_role_permissions
    where organization_id = p_organization_id
      and role = p_role
      and permission_key = p_permission_key;
  end if;
end;
$$;

revoke all on function public.set_organization_role_permission(uuid, text, text, boolean) from public;
grant execute on function public.set_organization_role_permission(uuid, text, text, boolean) to authenticated;
