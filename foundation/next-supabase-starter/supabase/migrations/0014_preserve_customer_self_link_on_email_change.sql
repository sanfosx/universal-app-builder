create or replace function public.link_customer_to_verified_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_user_id uuid;
begin
  if tg_op = 'UPDATE' and old.linked_user_id is not null and old.linked_user_id = (select auth.uid()) then
    new.linked_user_id := old.linked_user_id;
    return new;
  end if;
  if new.email is null then new.linked_user_id := null; return new; end if;
  select u.id into v_user_id from auth.users u
  where lower(u.email) = lower(new.email) and u.email_confirmed_at is not null limit 1;
  new.linked_user_id := v_user_id;
  return new;
end;
$$;
revoke all on function public.link_customer_to_verified_user() from public, anon, authenticated;
