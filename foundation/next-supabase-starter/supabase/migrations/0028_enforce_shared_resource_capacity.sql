-- A bookable resource is shared across services: enforce its own capacity atomically.
create or replace function private.enforce_booking_resource_capacity()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_capacity integer; v_conflicts integer; v_lock_date date;
begin
  if new.resource_id is null or new.status not in ('pending','confirmed') then return new; end if;
  if new.status='pending' and new.hold_expires_at is not null and new.hold_expires_at<=now() then return new; end if;
  v_lock_date := (new.starts_at at time zone 'UTC')::date;
  perform pg_advisory_xact_lock(hashtextextended(new.organization_id::text||':resource:'||new.resource_id::text||':'||v_lock_date::text,0));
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

drop trigger if exists reservations_resource_capacity on public.reservations;
create trigger reservations_resource_capacity before insert or update of starts_at,ends_at,resource_id,status on public.reservations
for each row execute function private.enforce_booking_resource_capacity();
