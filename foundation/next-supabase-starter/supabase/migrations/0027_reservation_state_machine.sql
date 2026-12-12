create or replace function private.log_reservation_status_change()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_action text;
begin
  -- Public token RPCs write their own audit entries; this trigger records staff actions only.
  if new.status is distinct from old.status and auth.uid() is not null then
    v_action := case new.status
      when 'confirmed' then 'confirmed'
      when 'cancelled' then 'cancelled'
      when 'completed' then 'completed'
      when 'no_show' then 'no_show'
      else 'created'
    end;
    insert into public.reservation_audit_log(
      organization_id,reservation_id,actor_user_id,actor_type,action,old_values,new_values
    ) values (
      new.organization_id,new.id,auth.uid(),'staff',v_action,
      jsonb_build_object('status',old.status),
      jsonb_build_object('status',new.status)
    );
  end if;
  return new;
end;
$$;

create or replace function private.enforce_reservation_status_transition()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if not (
      (old.status='pending' and new.status in ('confirmed','cancelled'))
      or (old.status='confirmed' and new.status in ('cancelled','completed','no_show'))
    ) then
      raise exception 'Transición de estado no permitida';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists reservations_status_transition on public.reservations;
create trigger reservations_status_transition before update of status on public.reservations
for each row execute function private.enforce_reservation_status_transition();
