create or replace function public.get_public_reservation(p_token_hash text)
returns table(
  reservation_id uuid,
  organization_name text,
  service_name text,
  guest_name text,
  starts_at timestamptz,
  ends_at timestamptz,
  booking_status text,
  price numeric,
  currency char(3)
)
language sql stable security definer set search_path = ''
as $$
  select r.id,o.name,r.service_name,r.guest_name,r.starts_at,r.ends_at,r.status,r.price,r.currency
  from public.reservation_access_tokens t
  join public.reservations r on r.id=t.reservation_id
  join public.organizations o on o.id=r.organization_id
  where t.token_hash=p_token_hash and t.revoked_at is null and t.expires_at>now()
  limit 1;
$$;

revoke all on function public.get_public_reservation(text) from public;
grant execute on function public.get_public_reservation(text) to anon,authenticated;

create or replace function private.log_reservation_status_change()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_action text;
  v_actor text;
begin
  if new.status is distinct from old.status then
    v_action := case new.status
      when 'confirmed' then 'confirmed'
      when 'cancelled' then 'cancelled'
      when 'completed' then 'completed'
      when 'no_show' then 'no_show'
      else 'created'
    end;
    v_actor := case when auth.uid() is null then 'system' else 'staff' end;
    insert into public.reservation_audit_log(
      organization_id,reservation_id,actor_user_id,actor_type,action,old_values,new_values
    ) values (
      new.organization_id,new.id,auth.uid(),v_actor,v_action,
      jsonb_build_object('status',old.status),
      jsonb_build_object('status',new.status)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists reservations_status_audit on public.reservations;
create trigger reservations_status_audit after update on public.reservations
for each row execute function private.log_reservation_status_change();
