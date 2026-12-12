-- Reservations and scheduling module.
create table public.booking_resources (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  resource_type text not null default 'staff' check (resource_type in ('staff','room','equipment','other')),
  description text,
  capacity integer not null default 1 check (capacity between 1 and 1000),
  is_active boolean not null default true,
  is_public boolean not null default true,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,id)
);

create table public.booking_availability_rules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  resource_id uuid,
  weekday smallint not null check (weekday between 0 and 6),
  starts_at time not null,
  ends_at time not null,
  timezone text not null default 'UTC',
  slot_interval_minutes integer not null default 15 check (slot_interval_minutes between 5 and 240),
  is_active boolean not null default true,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  foreign key (organization_id,resource_id) references public.booking_resources(organization_id,id) on delete cascade
);

create table public.booking_availability_exceptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  resource_id uuid,
  exception_date date not null,
  starts_at time not null,
  ends_at time not null,
  is_available boolean not null default false,
  reason text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  foreign key (organization_id,resource_id) references public.booking_resources(organization_id,id) on delete cascade
);

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  service_id uuid not null,
  resource_id uuid,
  customer_id uuid,
  customer_user_id uuid references auth.users(id) on delete set null,
  guest_name text not null check (length(trim(guest_name)) between 2 and 160),
  guest_email text not null check (guest_email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$'),
  guest_phone text,
  service_name text not null,
  duration_minutes integer not null check (duration_minutes between 5 and 10080),
  price numeric(14,2) not null check (price >= 0),
  currency char(3) not null default 'ARS' check (currency ~ '^[A-Z]{3}$'),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  buffer_before_minutes integer not null default 0,
  buffer_after_minutes integer not null default 0,
  status text not null default 'pending' check (status in ('pending','confirmed','cancelled','completed','no_show')),
  notes text,
  cancellation_reason text,
  hold_expires_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reservations_valid_range check (ends_at > starts_at),
  foreign key (organization_id,service_id) references public.services(organization_id,id),
  foreign key (organization_id,resource_id) references public.booking_resources(organization_id,id)
);

create table public.reservation_access_tokens (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.reservation_audit_log (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_type text not null check (actor_type in ('customer_link','staff','system')),
  action text not null check (action in ('created','confirmed','rescheduled','cancelled','completed','no_show','token_revoked')),
  old_values jsonb,
  new_values jsonb,
  created_at timestamptz not null default now()
);

create index booking_resources_org_active_idx on public.booking_resources(organization_id,is_active);
create index booking_rules_lookup_idx on public.booking_availability_rules(organization_id,weekday,resource_id) where is_active;
create index booking_exceptions_lookup_idx on public.booking_availability_exceptions(organization_id,exception_date,resource_id);
create index reservations_org_start_idx on public.reservations(organization_id,starts_at desc);
create index reservations_resource_start_idx on public.reservations(organization_id,resource_id,starts_at) where status in ('pending','confirmed');
create index reservations_customer_idx on public.reservations(organization_id,customer_id,created_at desc);
create index reservation_tokens_reservation_idx on public.reservation_access_tokens(reservation_id);

create trigger booking_resources_updated_at before update on public.booking_resources
for each row execute function public.set_products_updated_at();
create trigger booking_rules_updated_at before update on public.booking_availability_rules
for each row execute function public.set_products_updated_at();
create trigger reservations_updated_at before update on public.reservations
for each row execute function public.set_products_updated_at();

alter table public.booking_resources enable row level security;
alter table public.booking_availability_rules enable row level security;
alter table public.booking_availability_exceptions enable row level security;
alter table public.reservations enable row level security;
alter table public.reservation_access_tokens enable row level security;
alter table public.reservation_audit_log enable row level security;

grant select,insert,update,delete on public.booking_resources,public.booking_availability_rules,public.booking_availability_exceptions,public.reservations to authenticated;
revoke all on public.booking_resources,public.booking_availability_rules,public.booking_availability_exceptions from anon;
grant select (id,organization_id,name,resource_type,description,capacity,is_public) on public.booking_resources to anon;
grant select (id,organization_id,resource_id,weekday,starts_at,ends_at,timezone,slot_interval_minutes) on public.booking_availability_rules to anon;
grant select (id,organization_id,resource_id,exception_date,starts_at,ends_at,is_available) on public.booking_availability_exceptions to anon;
revoke all on public.reservation_access_tokens,public.reservation_audit_log from anon,authenticated;

create policy booking_resources_read on public.booking_resources for select to authenticated
using (public.has_organization_permission(organization_id,'reservations.read'));
create policy booking_resources_create on public.booking_resources for insert to authenticated
with check (public.has_organization_permission(organization_id,'availability.manage') and created_by=(select auth.uid()));
create policy booking_resources_update on public.booking_resources for update to authenticated
using (public.has_organization_permission(organization_id,'availability.manage'))
with check (public.has_organization_permission(organization_id,'availability.manage'));
create policy booking_resources_delete on public.booking_resources for delete to authenticated
using (public.has_organization_permission(organization_id,'availability.manage'));

create policy booking_rules_read on public.booking_availability_rules for select to authenticated
using (public.has_organization_permission(organization_id,'availability.read'));
create policy booking_rules_manage on public.booking_availability_rules for all to authenticated
using (public.has_organization_permission(organization_id,'availability.manage'))
with check (public.has_organization_permission(organization_id,'availability.manage') and created_by=(select auth.uid()));

create policy booking_exceptions_read on public.booking_availability_exceptions for select to authenticated
using (public.has_organization_permission(organization_id,'availability.read'));
create policy booking_exceptions_manage on public.booking_availability_exceptions for all to authenticated
using (public.has_organization_permission(organization_id,'availability.manage'))
with check (public.has_organization_permission(organization_id,'availability.manage') and created_by=(select auth.uid()));

create policy reservations_read on public.reservations for select to authenticated
using (
  public.has_organization_permission(organization_id,'reservations.read')
  or customer_user_id=(select auth.uid())
);
create policy reservations_staff_update on public.reservations for update to authenticated
using (public.has_organization_permission(organization_id,'reservations.update'))
with check (public.has_organization_permission(organization_id,'reservations.update'));

create policy booking_resources_public_read on public.booking_resources for select to anon
using (is_active=true and is_public=true);
create policy booking_rules_public_read on public.booking_availability_rules for select to anon
using (is_active=true);
create policy booking_exceptions_public_read on public.booking_availability_exceptions for select to anon
using (is_available=true);

-- All public booking creation and token management happens through narrow RPC functions.
create or replace function public.create_public_reservation(
  p_organization_slug text,
  p_service_id uuid,
  p_resource_id uuid,
  p_local_start timestamp without time zone,
  p_timezone text,
  p_guest_name text,
  p_guest_email text,
  p_guest_phone text,
  p_token_hash text,
  p_currency text default 'ARS'
) returns table(reservation_id uuid, starts_at timestamptz, ends_at timestamptz, booking_status text)
language plpgsql security definer set search_path = ''
as $$
declare
  v_org public.organizations%rowtype;
  v_service public.services%rowtype;
  v_resource public.booking_resources%rowtype;
  v_start timestamptz;
  v_end timestamptz;
  v_busy_start timestamptz;
  v_busy_end timestamptz;
  v_local_end timestamp without time zone;
  v_weekday integer;
  v_active_count integer;
  v_capacity integer;
  v_rule_exists boolean;
  v_exception_open boolean;
  v_exception_closed boolean;
  v_reservation_id uuid;
begin
  if p_timezone is null or length(p_timezone) > 80 then raise exception 'Zona horaria inválida'; end if;
  if p_guest_name is null or length(trim(p_guest_name)) not between 2 and 160 then raise exception 'Nombre inválido'; end if;
  if p_guest_email is null or p_guest_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$' then raise exception 'Email inválido'; end if;
  if p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$' then raise exception 'Token inválido'; end if;
  if p_currency is null or p_currency !~ '^[A-Z]{3}$' then raise exception 'Moneda inválida'; end if;

  select * into v_org from public.organizations where slug=p_organization_slug;
  if not found then raise exception 'Negocio no encontrado'; end if;
  select * into v_service from public.services
    where id=p_service_id and organization_id=v_org.id and is_published and status='active'
      and archived_at is null and requires_booking=true;
  if not found then raise exception 'Servicio no disponible para reservas'; end if;

  if p_resource_id is not null then
    select * into v_resource from public.booking_resources
      where id=p_resource_id and organization_id=v_org.id and is_active and is_public;
    if not found then raise exception 'Recurso no disponible'; end if;
  end if;

  v_start := p_local_start at time zone p_timezone;
  v_end := v_start + make_interval(mins=>v_service.duration_minutes);
  v_busy_start := v_start - make_interval(mins=>v_service.buffer_before_minutes);
  v_busy_end := v_end + make_interval(mins=>v_service.buffer_after_minutes);
  v_local_end := p_local_start + make_interval(mins=>v_service.duration_minutes);
  if v_start <= now() then raise exception 'Seleccioná un horario futuro'; end if;
  v_weekday := extract(dow from p_local_start)::integer;

  perform pg_advisory_xact_lock(hashtextextended(v_org.id::text||':'||p_service_id::text||':'||coalesce(p_resource_id::text,'all')||':'||p_local_start::date::text,0));

  select exists(select 1 from public.booking_availability_rules r
    where r.organization_id=v_org.id and r.weekday=v_weekday and r.is_active
      and r.resource_id is not distinct from p_resource_id
      and r.timezone=p_timezone and r.starts_at <= p_local_start::time
      and r.ends_at >= v_local_end::time) into v_rule_exists;

  select exists(select 1 from public.booking_availability_exceptions e
    where e.organization_id=v_org.id and e.exception_date=p_local_start::date
      and e.resource_id is not distinct from p_resource_id and e.is_available
      and e.starts_at <= p_local_start::time and e.ends_at >= v_local_end::time) into v_exception_open;
  select exists(select 1 from public.booking_availability_exceptions e
    where e.organization_id=v_org.id and e.exception_date=p_local_start::date
      and e.resource_id is not distinct from p_resource_id and not e.is_available
      and p_local_start::time < e.ends_at and v_local_end::time > e.starts_at) into v_exception_closed;
  if v_exception_closed or not (v_rule_exists or v_exception_open) then
    raise exception 'El horario seleccionado no está disponible';
  end if;

  v_capacity := least(v_service.capacity,coalesce(v_resource.capacity,10000));
  select count(*) into v_active_count from public.reservations r
    where r.organization_id=v_org.id and r.service_id=p_service_id
      and r.resource_id is not distinct from p_resource_id
      and r.status in ('pending','confirmed')
      and (r.status='confirmed' or r.hold_expires_at > now())
      and (r.starts_at-make_interval(mins=>r.buffer_before_minutes)) < v_busy_end
      and (r.ends_at+make_interval(mins=>r.buffer_after_minutes)) > v_busy_start;
  if v_active_count >= v_capacity then raise exception 'El horario acaba de ocuparse. Elegí otro.'; end if;

  insert into public.reservations(
    organization_id,service_id,resource_id,guest_name,guest_email,guest_phone,service_name,
    duration_minutes,price,currency,starts_at,ends_at,buffer_before_minutes,buffer_after_minutes,
    status,hold_expires_at
  ) values (
    v_org.id,v_service.id,p_resource_id,trim(p_guest_name),lower(trim(p_guest_email)),nullif(trim(coalesce(p_guest_phone,'')),''),
    v_service.name,v_service.duration_minutes,v_service.price,p_currency,v_start,v_end,
    v_service.buffer_before_minutes,v_service.buffer_after_minutes,'pending',now()+interval '20 minutes'
  ) returning id into v_reservation_id;

  insert into public.reservation_access_tokens(reservation_id,token_hash,expires_at)
  values(v_reservation_id,p_token_hash,now()+interval '30 days');
  insert into public.reservation_audit_log(organization_id,reservation_id,actor_type,action,new_values)
  values(v_org.id,v_reservation_id,'customer_link','created',jsonb_build_object('status','pending','starts_at',v_start));
  return query select v_reservation_id,v_start,v_end,'pending'::text;
end;
$$;

create or replace function public.manage_public_reservation(
  p_token_hash text,
  p_action text,
  p_local_start timestamp without time zone default null,
  p_timezone text default 'UTC'
) returns table(reservation_id uuid, booking_status text, starts_at timestamptz, ends_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare
  v_res public.reservations%rowtype;
  v_service public.services%rowtype;
  v_resource public.booking_resources%rowtype;
  v_token public.reservation_access_tokens%rowtype;
  v_start timestamptz;
  v_end timestamptz;
  v_busy_start timestamptz;
  v_busy_end timestamptz;
  v_local_end timestamp without time zone;
  v_weekday integer;
  v_count integer;
  v_capacity integer;
  v_allowed boolean;
begin
  if p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$' then raise exception 'Enlace inválido'; end if;
  select t.* into v_token from public.reservation_access_tokens t
    where t.token_hash=p_token_hash and t.revoked_at is null and t.expires_at>now();
  if not found then raise exception 'El enlace venció o fue revocado'; end if;
  select r.* into v_res from public.reservations r where r.id=v_token.reservation_id;
  if not found or v_res.status in ('cancelled','completed','no_show') then raise exception 'La reserva ya no puede modificarse'; end if;
  select s.* into v_service from public.services s where s.id=v_res.service_id and s.organization_id=v_res.organization_id;
  if not found then raise exception 'Servicio no disponible'; end if;

  if p_action='cancel' then
    update public.reservations set status='cancelled',hold_expires_at=null where id=v_res.id;
    update public.reservation_access_tokens set revoked_at=now(),last_used_at=now() where id=v_token.id;
    insert into public.reservation_audit_log(organization_id,reservation_id,actor_type,action,old_values,new_values)
    values(v_res.organization_id,v_res.id,'customer_link','cancelled',jsonb_build_object('status',v_res.status),jsonb_build_object('status','cancelled'));
  elsif p_action='reschedule' then
    if p_local_start is null or p_timezone is null or length(p_timezone)>80 then raise exception 'Nuevo horario inválido'; end if;
    v_start:=p_local_start at time zone p_timezone;
    v_end:=v_start+make_interval(mins=>v_service.duration_minutes);
    v_busy_start:=v_start-make_interval(mins=>v_service.buffer_before_minutes);
    v_busy_end:=v_end+make_interval(mins=>v_service.buffer_after_minutes);
    v_local_end:=p_local_start+make_interval(mins=>v_service.duration_minutes);
    if v_start<=now() then raise exception 'Seleccioná un horario futuro'; end if;
    v_weekday:=extract(dow from p_local_start)::integer;
    perform pg_advisory_xact_lock(hashtextextended(v_res.organization_id::text||':'||v_res.service_id::text||':'||coalesce(v_res.resource_id::text,'all')||':'||p_local_start::date::text,0));
    select exists(select 1 from public.booking_availability_rules r
      where r.organization_id=v_res.organization_id and r.weekday=v_weekday and r.is_active
        and r.resource_id is not distinct from v_res.resource_id and r.timezone=p_timezone
        and r.starts_at<=p_local_start::time and r.ends_at>=v_local_end::time)
      or exists(select 1 from public.booking_availability_exceptions e
        where e.organization_id=v_res.organization_id and e.exception_date=p_local_start::date
          and e.resource_id is not distinct from v_res.resource_id and e.is_available
          and e.starts_at<=p_local_start::time and e.ends_at>=v_local_end::time)
      into v_allowed;
    if not v_allowed or exists(select 1 from public.booking_availability_exceptions e
      where e.organization_id=v_res.organization_id and e.exception_date=p_local_start::date
        and e.resource_id is not distinct from v_res.resource_id and not e.is_available
        and p_local_start::time<e.ends_at and v_local_end::time>e.starts_at) then
      raise exception 'El nuevo horario no está disponible';
    end if;
    select count(*) into v_count from public.reservations r where r.organization_id=v_res.organization_id
      and r.service_id=v_res.service_id and r.resource_id is not distinct from v_res.resource_id
      and r.id<>v_res.id and r.status in ('pending','confirmed')
      and (r.status='confirmed' or r.hold_expires_at>now())
      and (r.starts_at-make_interval(mins=>r.buffer_before_minutes))<v_busy_end
      and (r.ends_at+make_interval(mins=>r.buffer_after_minutes))>v_busy_start;
    v_capacity:=least(v_service.capacity,coalesce((select br.capacity from public.booking_resources br where br.id=v_res.resource_id),10000));
    if v_count>=v_capacity then raise exception 'El horario acaba de ocuparse'; end if;
    update public.reservations set starts_at=v_start,ends_at=v_end,status='pending',hold_expires_at=now()+interval '20 minutes'
      where id=v_res.id;
    update public.reservation_access_tokens set last_used_at=now() where id=v_token.id;
    insert into public.reservation_audit_log(organization_id,reservation_id,actor_type,action,old_values,new_values)
    values(v_res.organization_id,v_res.id,'customer_link','rescheduled',jsonb_build_object('starts_at',v_res.starts_at),jsonb_build_object('starts_at',v_start));
  else
    raise exception 'Acción no permitida';
  end if;
  return query select r.id,r.status,r.starts_at,r.ends_at from public.reservations r where r.id=v_res.id;
end;
$$;

revoke all on function public.create_public_reservation(text,uuid,uuid,timestamp without time zone,text,text,text,text,text,text) from public;
revoke all on function public.manage_public_reservation(text,text,timestamp without time zone,text) from public;
grant execute on function public.create_public_reservation(text,uuid,uuid,timestamp without time zone,text,text,text,text,text,text) to anon,authenticated;
grant execute on function public.manage_public_reservation(text,text,timestamp without time zone,text) to anon,authenticated;

-- Seed explicit staff permissions; owners/admins already inherit all organization permissions.
insert into public.organization_role_permissions(organization_id,role,permission_key)
select o.id,'staff',p.permission_key
from public.organizations o
cross join (values
  ('reservations.read'),('reservations.create'),('reservations.update'),
  ('availability.read')
) as p(permission_key)
on conflict (organization_id,role,permission_key) do nothing;
