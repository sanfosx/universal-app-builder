create or replace function private.enforce_booking_resource_capacity()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_capacity integer; v_conflicts integer;
begin
  if new.resource_id is null or new.status not in ('pending','confirmed') then return new; end if;
  if new.status='pending' and new.hold_expires_at is not null and new.hold_expires_at<=now() then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended(new.organization_id::text||':resource:'||new.resource_id::text,0));
  select br.capacity into v_capacity from public.booking_resources br
    where br.id=new.resource_id and br.organization_id=new.organization_id and br.is_active;
  if v_capacity is null then raise exception 'El recurso ya no está disponible'; end if;
  select count(*) into v_conflicts from public.reservations r
    where r.organization_id=new.organization_id and r.resource_id=new.resource_id
      and r.id is distinct from new.id
      and r.status in ('pending','confirmed')
      and (r.status='confirmed' or r.hold_expires_at>now())
      and (r.starts_at-make_interval(mins=>r.buffer_before_minutes)) <
        (new.ends_at+make_interval(mins=>new.buffer_after_minutes))
      and (r.ends_at+make_interval(mins=>r.buffer_after_minutes)) >
        (new.starts_at-make_interval(mins=>new.buffer_before_minutes));
  if v_conflicts>=v_capacity then raise exception 'El recurso ya está ocupado en ese horario'; end if;
  return new;
end;
$$;

create or replace function public.get_public_available_slots(
  p_organization_slug text,
  p_service_id uuid,
  p_date date,
  p_resource_id uuid default null,
  p_timezone text default 'UTC'
) returns table(local_start timestamp without time zone)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_org_id uuid;
  v_service public.services%rowtype;
  v_capacity integer;
begin
  select o.id into v_org_id from public.organizations o where o.slug=p_organization_slug;
  if v_org_id is null then return; end if;
  select s.* into v_service from public.services s
    where s.id=p_service_id and s.organization_id=v_org_id
      and s.is_published and s.status='active' and s.archived_at is null and s.requires_booking;
  if not found then return; end if;
  if p_resource_id is not null and not exists(
    select 1 from public.booking_resources br where br.id=p_resource_id
      and br.organization_id=v_org_id and br.is_active and br.is_public
  ) then return; end if;
  v_capacity:=least(v_service.capacity,coalesce((select br.capacity from public.booking_resources br where br.id=p_resource_id),10000));

  return query
  with candidates as (
    select gs as slot
    from public.booking_availability_rules r
    cross join lateral generate_series(p_date+r.starts_at,(p_date+r.ends_at)-make_interval(mins=>v_service.duration_minutes),make_interval(mins=>r.slot_interval_minutes)) gs
    where r.organization_id=v_org_id and r.weekday=extract(dow from p_date)::integer
      and r.is_active and r.resource_id is not distinct from p_resource_id and r.timezone=p_timezone
    union
    select gs as slot
    from public.booking_availability_exceptions e
    cross join lateral generate_series(p_date+e.starts_at,(p_date+e.ends_at)-make_interval(mins=>v_service.duration_minutes),interval '15 minutes') gs
    where e.organization_id=v_org_id and e.exception_date=p_date and e.is_available and e.resource_id is not distinct from p_resource_id
  )
  select c.slot from candidates c
  where (c.slot at time zone p_timezone)>now()
    and not exists(
      select 1 from public.booking_availability_exceptions e
      where e.organization_id=v_org_id and e.exception_date=p_date and e.resource_id is not distinct from p_resource_id
        and not e.is_available and c.slot::time<e.ends_at
        and (c.slot+make_interval(mins=>v_service.duration_minutes))::time>e.starts_at
    )
    and (
      select count(*) from public.reservations r
      where r.organization_id=v_org_id
        and (
          (p_resource_id is not null and r.resource_id=p_resource_id)
          or (p_resource_id is null and r.resource_id is null and r.service_id=p_service_id)
        )
        and r.status in ('pending','confirmed') and (r.status='confirmed' or r.hold_expires_at>now())
        and (r.starts_at-make_interval(mins=>r.buffer_before_minutes)) < ((c.slot at time zone p_timezone)+make_interval(mins=>v_service.duration_minutes+v_service.buffer_after_minutes))
        and (r.ends_at+make_interval(mins=>r.buffer_after_minutes)) > ((c.slot at time zone p_timezone)-make_interval(mins=>v_service.buffer_before_minutes))
    ) < v_capacity
  order by c.slot;
end;
$$;

create or replace function public.get_public_reservation(p_token_hash text)
returns table(
  reservation_id uuid, organization_name text, service_name text, guest_name text,
  starts_at timestamptz, ends_at timestamptz, booking_status text, price numeric, currency char(3)
)
language sql stable security definer set search_path = ''
as $$
  select r.id,o.name,r.service_name,r.guest_name,r.starts_at,r.ends_at,r.status,r.price,r.currency
  from public.reservation_access_tokens t
  join public.reservations r on r.id=t.reservation_id
  join public.organizations o on o.id=r.organization_id
  where t.token_hash=p_token_hash and t.expires_at>now()
  limit 1;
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
      and (
        (v_res.resource_id is not null and r.resource_id=v_res.resource_id)
        or (v_res.resource_id is null and r.resource_id is null and r.service_id=v_res.service_id)
      )
      and r.id<>v_res.id and r.status in ('pending','confirmed')
      and (r.status='confirmed' or r.hold_expires_at>now())
      and (r.starts_at-make_interval(mins=>r.buffer_before_minutes))<v_busy_end
      and (r.ends_at+make_interval(mins=>r.buffer_after_minutes))>v_busy_start;
    v_capacity:=least(v_service.capacity,coalesce((select br.capacity from public.booking_resources br where br.id=v_res.resource_id),10000));
    if v_count>=v_capacity then raise exception 'El horario acaba de ocuparse'; end if;
    update public.reservations set starts_at=v_start,ends_at=v_end,
      hold_expires_at=case when v_res.status='pending' then now()+interval '20 minutes' else null end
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
