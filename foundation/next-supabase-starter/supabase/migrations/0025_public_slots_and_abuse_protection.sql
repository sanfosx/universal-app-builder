-- Public availability lookup and per-email abuse throttling.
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
    cross join lateral generate_series(
      p_date::timestamp+r.starts_at,
      p_date::timestamp+r.ends_at-make_interval(mins=>v_service.duration_minutes),
      make_interval(mins=>r.slot_interval_minutes)
    ) gs
    where r.organization_id=v_org_id and r.weekday=extract(dow from p_date)::integer
      and r.is_active and r.resource_id is not distinct from p_resource_id
      and r.timezone=p_timezone
    union
    select gs as slot
    from public.booking_availability_exceptions e
    cross join lateral generate_series(
      p_date::timestamp+e.starts_at,
      p_date::timestamp+e.ends_at-make_interval(mins=>v_service.duration_minutes),
      interval '15 minutes'
    ) gs
    where e.organization_id=v_org_id and e.exception_date=p_date
      and e.is_available and e.resource_id is not distinct from p_resource_id
  )
  select c.slot from candidates c
  where (c.slot at time zone p_timezone)>now()
    and not exists(
      select 1 from public.booking_availability_exceptions e
      where e.organization_id=v_org_id and e.exception_date=p_date
        and e.resource_id is not distinct from p_resource_id and not e.is_available
        and c.slot::time<e.ends_at
        and (c.slot+make_interval(mins=>v_service.duration_minutes))::time>e.starts_at
    )
    and (
      select count(*) from public.reservations r
      where r.organization_id=v_org_id and r.service_id=p_service_id
        and r.resource_id is not distinct from p_resource_id
        and r.status in ('pending','confirmed')
        and (r.status='confirmed' or r.hold_expires_at>now())
        and (r.starts_at-make_interval(mins=>r.buffer_before_minutes)) <
          ((c.slot at time zone p_timezone)+make_interval(mins=>v_service.duration_minutes+v_service.buffer_after_minutes)) at time zone p_timezone
        and (r.ends_at+make_interval(mins=>r.buffer_after_minutes)) >
          ((c.slot at time zone p_timezone)-make_interval(mins=>v_service.buffer_before_minutes)) at time zone p_timezone
    ) < v_capacity
  order by c.slot;
end;
$$;

revoke all on function public.get_public_available_slots(text,uuid,date,uuid,text) from public;
grant execute on function public.get_public_available_slots(text,uuid,date,uuid,text) to anon,authenticated;

create or replace function private.throttle_public_reservation_by_email()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_recent_count integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(new.organization_id::text||':'||lower(new.guest_email),0));
  select count(*) into v_recent_count from public.reservations r
    where r.organization_id=new.organization_id
      and lower(r.guest_email)=lower(new.guest_email)
      and r.created_at>now()-interval '1 hour';
  if v_recent_count>=5 then
    raise exception 'Se alcanzó el límite de solicitudes para este correo. Intentá nuevamente más tarde.';
  end if;
  return new;
end;
$$;

drop trigger if exists reservations_email_rate_limit on public.reservations;
create trigger reservations_email_rate_limit before insert on public.reservations
for each row execute function private.throttle_public_reservation_by_email();
