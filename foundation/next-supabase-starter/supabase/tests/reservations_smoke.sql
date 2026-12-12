-- Run in Supabase SQL Editor as postgres. All fixture rows are rolled back.
begin;

do $$
declare
  v_org uuid;
  v_owner uuid;
  v_service uuid;
  v_service_two uuid;
  v_resource uuid;
  v_day date := current_date + 7;
  v_start timestamp;
  v_new_start timestamp;
  v_reservation uuid;
  v_status text;
  v_audit_count integer;
begin
  select id into v_org from public.organizations where slug='universal-app-builder-demo';
  select id into v_owner from auth.users where email='sanfosx@gmail.com' limit 1;
  select id into v_service from public.services where organization_id=v_org and is_published and requires_booking and archived_at is null order by name limit 1;
  select id into v_service_two from public.services where organization_id=v_org and is_published and requires_booking and archived_at is null and id<>v_service order by name limit 1;
  if v_org is null or v_owner is null or v_service is null then
    raise exception 'Demo organization, owner or published service missing';
  end if;

  v_start := v_day::timestamp + time '10:00';
  v_new_start := v_day::timestamp + time '12:00';

  insert into public.booking_availability_rules(organization_id,resource_id,weekday,starts_at,ends_at,timezone,slot_interval_minutes,created_by)
  values(v_org,null,extract(dow from v_day)::integer,'09:00','18:00','America/Argentina/Buenos_Aires',30,v_owner);

  if not exists(select 1 from public.get_public_available_slots(
    'universal-app-builder-demo',v_service,v_day,null,'America/Argentina/Buenos_Aires'
  )) then raise exception 'No public slots were generated'; end if;

  select reservation_id into v_reservation from public.create_public_reservation(
    'universal-app-builder-demo',v_service,null,v_start,'America/Argentina/Buenos_Aires',
    'Reserva Smoke Test','reservations-smoke@example.com','',repeat('a',64),'ARS'
  );
  select booking_status into v_status from public.get_public_reservation(repeat('a',64));
  if v_status<>'pending' then raise exception 'Public token lookup did not return pending reservation'; end if;

  update public.reservations set status='confirmed',hold_expires_at=null where id=v_reservation;
  perform * from public.manage_public_reservation(repeat('a',64),'reschedule',v_new_start,'America/Argentina/Buenos_Aires');
  select status into v_status from public.reservations where id=v_reservation;
  if v_status<>'confirmed' then raise exception 'Reschedule did not preserve confirmed state'; end if;

  perform * from public.manage_public_reservation(repeat('a',64),'cancel',null,'America/Argentina/Buenos_Aires');
  select booking_status into v_status from public.get_public_reservation(repeat('a',64));
  if v_status<>'cancelled' then raise exception 'Revoked management token should allow read-only cancellation status'; end if;
  select count(*) into v_audit_count from public.reservation_audit_log where reservation_id=v_reservation;
  if v_audit_count<>3 then raise exception 'Expected create, reschedule and cancel audit events; got %',v_audit_count; end if;

  if v_service_two is not null then
    insert into public.booking_resources(organization_id,name,resource_type,capacity,is_active,is_public,created_by)
    values(v_org,'Smoke test shared resource','staff',1,true,true,v_owner)
    returning id into v_resource;
    insert into public.booking_availability_rules(organization_id,resource_id,weekday,starts_at,ends_at,timezone,slot_interval_minutes,created_by)
    values(v_org,v_resource,extract(dow from v_day)::integer,'09:00','18:00','America/Argentina/Buenos_Aires',30,v_owner);
    perform * from public.create_public_reservation(
      'universal-app-builder-demo',v_service,v_resource,v_start,'America/Argentina/Buenos_Aires',
      'Recurso A','resource-a-smoke@example.com','',repeat('b',64),'ARS'
    );
    begin
      perform * from public.create_public_reservation(
        'universal-app-builder-demo',v_service_two,v_resource,v_start,'America/Argentina/Buenos_Aires',
        'Recurso B','resource-b-smoke@example.com','',repeat('c',64),'ARS'
      );
      raise exception 'Shared resource accepted overlapping services';
    exception when others then
      if sqlerrm not like '%recurso ya está ocupado%' then raise; end if;
    end;
  end if;
end;
$$;

rollback;
