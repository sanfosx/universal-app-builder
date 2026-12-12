-- Sales and payment ledger: sales are immutable snapshots issued from confirmed orders.
create table public.sales (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  sale_number text not null,
  order_id uuid,
  customer_id uuid references public.customers(id) on delete set null,
  customer_user_id uuid references auth.users(id) on delete set null,
  customer_name text not null check (length(trim(customer_name)) between 2 and 160),
  customer_email text,
  customer_phone text,
  status text not null default 'issued' check (status in ('issued','voided')),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  subtotal numeric(14,2) not null check (subtotal >= 0),
  discount_total numeric(14,2) not null check (discount_total >= 0),
  tax_total numeric(14,2) not null check (tax_total >= 0),
  total numeric(14,2) not null check (total >= 0),
  notes text,
  void_reason text,
  issued_at timestamptz not null default now(),
  voided_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,id),
  unique (organization_id,sale_number),
  constraint sales_order_same_org foreign key (organization_id,order_id)
    references public.orders(organization_id,id) on delete restrict
);
create unique index sales_one_per_order_idx on public.sales(organization_id,order_id) where order_id is not null;
create index sales_org_issued_idx on public.sales(organization_id,issued_at desc);
create index sales_customer_idx on public.sales(customer_user_id,issued_at desc) where customer_user_id is not null;

create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  sale_id uuid not null,
  order_item_id uuid references public.order_items(id) on delete set null,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_name text not null,
  variant_name text,
  sku text,
  quantity integer not null check (quantity between 1 and 100000),
  unit_price numeric(14,2) not null check (unit_price >= 0),
  discount_rate numeric(5,2) not null check (discount_rate between 0 and 100),
  tax_rate numeric(5,2) not null check (tax_rate between 0 and 100),
  line_subtotal numeric(14,2) not null check (line_subtotal >= 0),
  line_discount numeric(14,2) not null check (line_discount >= 0),
  line_tax numeric(14,2) not null check (line_tax >= 0),
  line_total numeric(14,2) not null check (line_total >= 0),
  created_at timestamptz not null default now(),
  constraint sale_items_sale_same_org foreign key (organization_id,sale_id)
    references public.sales(organization_id,id) on delete cascade
);
create index sale_items_sale_idx on public.sale_items(organization_id,sale_id);

create table public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  sale_id uuid not null,
  direction text not null check (direction in ('charge','refund')),
  method text not null check (method in ('cash','bank_transfer','debit_card','credit_card','wallet','other')),
  status text not null default 'pending' check (status in ('pending','succeeded','failed','cancelled')),
  provider text not null default 'manual' check (provider in ('manual','mercadopago','stripe','paypal','other')),
  provider_reference text,
  idempotency_key text,
  amount numeric(14,2) not null check (amount > 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  note text,
  created_by uuid references auth.users(id) on delete set null,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint payment_sale_same_org foreign key (organization_id,sale_id)
    references public.sales(organization_id,id) on delete restrict
);
create index payment_sale_created_idx on public.payment_transactions(organization_id,sale_id,created_at desc);
create unique index payment_idempotency_idx on public.payment_transactions(organization_id,idempotency_key)
  where idempotency_key is not null;
create unique index payment_provider_reference_idx on public.payment_transactions(organization_id,provider,provider_reference)
  where provider_reference is not null;

create table public.sales_audit_log (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  sale_id uuid not null,
  payment_transaction_id uuid references public.payment_transactions(id) on delete set null,
  actor_user_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in ('sale_issued','sale_voided','payment_recorded','payment_status_changed')),
  old_value text,
  new_value text,
  note text,
  created_at timestamptz not null default now(),
  constraint sales_audit_same_org foreign key (organization_id,sale_id)
    references public.sales(organization_id,id) on delete cascade
);
create index sales_audit_sale_idx on public.sales_audit_log(organization_id,sale_id,created_at desc);

create or replace function public.set_sales_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger sales_updated_at before update on public.sales
for each row execute function public.set_sales_updated_at();

alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.payment_transactions enable row level security;
alter table public.sales_audit_log enable row level security;

grant select on public.sales,public.sale_items,public.payment_transactions,public.sales_audit_log to authenticated;
revoke all on public.sales,public.sale_items,public.payment_transactions,public.sales_audit_log from anon;
revoke insert,update,delete on public.sales,public.sale_items,public.payment_transactions,public.sales_audit_log from anon,authenticated;

create policy sales_read on public.sales for select to authenticated
using (public.has_organization_permission(organization_id,'sales.read') or customer_user_id=(select auth.uid()));
create policy sale_items_read on public.sale_items for select to authenticated
using (exists (
  select 1 from public.sales s where s.id=sale_items.sale_id and s.organization_id=sale_items.organization_id
    and (public.has_organization_permission(s.organization_id,'sales.read') or s.customer_user_id=(select auth.uid()))
));
create policy payments_read on public.payment_transactions for select to authenticated
using (exists (
  select 1 from public.sales s where s.id=payment_transactions.sale_id and s.organization_id=payment_transactions.organization_id
    and (public.has_organization_permission(s.organization_id,'payments.read')
      or public.has_organization_permission(s.organization_id,'sales.read')
      or s.customer_user_id=(select auth.uid()))
));
create policy sales_audit_read on public.sales_audit_log for select to authenticated
using (public.has_organization_permission(organization_id,'sales.read'));

-- Security-invoker view: underlying sales and payment RLS remains effective.
create or replace view public.sale_payment_summary
with (security_invoker = true)
as
select s.id as sale_id,s.organization_id,s.sale_number,s.total,s.currency,
  coalesce(sum(case when p.status='succeeded' and p.direction='charge' then p.amount
                    when p.status='succeeded' and p.direction='refund' then -p.amount
                    else 0 end),0)::numeric(14,2) as net_paid,
  greatest(s.total-coalesce(sum(case when p.status='succeeded' and p.direction='charge' then p.amount
                    when p.status='succeeded' and p.direction='refund' then -p.amount
                    else 0 end),0),0)::numeric(14,2) as balance_due,
  case
    when coalesce(sum(case when p.status='succeeded' and p.direction='charge' then p.amount
                           when p.status='succeeded' and p.direction='refund' then -p.amount
                           else 0 end),0) >= s.total and s.total > 0 then 'paid'
    when coalesce(sum(case when p.status='succeeded' and p.direction='charge' then p.amount
                           when p.status='succeeded' and p.direction='refund' then -p.amount
                           else 0 end),0) > 0 then 'partial'
    when coalesce(sum(case when p.status='succeeded' and p.direction='refund' then p.amount else 0 end),0) > 0 then 'refunded'
    else 'unpaid'
  end as payment_status
from public.sales s
left join public.payment_transactions p on p.sale_id=s.id and p.organization_id=s.organization_id
group by s.id,s.organization_id,s.sale_number,s.total,s.currency;
grant select on public.sale_payment_summary to authenticated;
revoke all on public.sale_payment_summary from anon;

create or replace function public.issue_sale_from_order(p_organization_id uuid,p_order_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_order public.orders%rowtype;
  v_sale_id uuid;
  v_number text := 'VTA-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
  v_item record;
begin
  if v_actor is null or not public.has_organization_permission(p_organization_id,'sales.create') then
    raise exception 'Insufficient permissions' using errcode='42501';
  end if;
  select * into v_order from public.orders where id=p_order_id and organization_id=p_organization_id for update;
  if not found then raise exception 'Order not found' using errcode='P0002'; end if;
  if v_order.status not in ('confirmed','processing','ready','completed') then
    raise exception 'Only confirmed or fulfilled orders can be issued as sales' using errcode='22023';
  end if;
  select id into v_sale_id from public.sales where organization_id=p_organization_id and order_id=p_order_id;
  if v_sale_id is not null then return v_sale_id; end if;

  insert into public.sales(
    organization_id,sale_number,order_id,customer_id,customer_user_id,customer_name,customer_email,customer_phone,
    currency,subtotal,discount_total,tax_total,total,notes,created_by
  ) values (
    p_organization_id,v_number,p_order_id,v_order.customer_id,v_order.customer_user_id,v_order.customer_name,
    v_order.customer_email,v_order.customer_phone,v_order.currency,v_order.subtotal,v_order.discount_total,
    v_order.tax_total,v_order.total,v_order.notes,v_actor
  ) returning id into v_sale_id;

  for v_item in select * from public.order_items where organization_id=p_organization_id and order_id=p_order_id order by created_at,id
  loop
    insert into public.sale_items(
      organization_id,sale_id,order_item_id,product_id,variant_id,product_name,variant_name,sku,quantity,unit_price,
      discount_rate,tax_rate,line_subtotal,line_discount,line_tax,line_total
    ) values (
      p_organization_id,v_sale_id,v_item.id,v_item.product_id,v_item.variant_id,v_item.product_name,v_item.variant_name,
      v_item.sku,v_item.quantity,v_item.unit_price,v_item.discount_rate,v_item.tax_rate,v_item.line_subtotal,
      v_item.line_discount,v_item.line_tax,v_item.line_total
    );
  end loop;

  insert into public.sales_audit_log(organization_id,sale_id,actor_user_id,event_type,new_value,note)
  values(p_organization_id,v_sale_id,v_actor,'sale_issued',v_order.order_number,'Venta emitida desde pedido');
  return v_sale_id;
end;
$$;
revoke all on function public.issue_sale_from_order(uuid,uuid) from public,anon;
grant execute on function public.issue_sale_from_order(uuid,uuid) to authenticated;

create or replace function public.void_sale(p_organization_id uuid,p_sale_id uuid,p_reason text)
returns void language plpgsql security definer set search_path=''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_sale public.sales%rowtype;
  v_net_paid numeric(14,2);
  v_pending integer;
begin
  if v_actor is null or not public.has_organization_permission(p_organization_id,'sales.update') then
    raise exception 'Insufficient permissions' using errcode='42501';
  end if;
  select * into v_sale from public.sales where id=p_sale_id and organization_id=p_organization_id for update;
  if not found then raise exception 'Sale not found' using errcode='P0002'; end if;
  if v_sale.status <> 'issued' then raise exception 'Sale is not active' using errcode='22023'; end if;
  select coalesce(sum(case when direction='charge' then amount else -amount end),0)
    into v_net_paid from public.payment_transactions
    where organization_id=p_organization_id and sale_id=p_sale_id and status='succeeded';
  select count(*) into v_pending from public.payment_transactions
    where organization_id=p_organization_id and sale_id=p_sale_id and status='pending';
  if v_net_paid > 0 or v_pending > 0 then
    raise exception 'Refund or cancel pending payments before voiding the sale' using errcode='23514';
  end if;
  update public.sales set status='voided',void_reason=nullif(left(trim(coalesce(p_reason,'')),1000),''),voided_at=now()
    where id=p_sale_id and organization_id=p_organization_id;
  insert into public.sales_audit_log(organization_id,sale_id,actor_user_id,event_type,old_value,new_value,note)
  values(p_organization_id,p_sale_id,v_actor,'sale_voided','issued','voided',nullif(left(trim(coalesce(p_reason,'')),1000),'')); 
end;
$$;
revoke all on function public.void_sale(uuid,uuid,text) from public,anon;
grant execute on function public.void_sale(uuid,uuid,text) to authenticated;

create or replace function public.record_payment(
  p_organization_id uuid,p_sale_id uuid,p_direction text,p_method text,p_amount numeric,
  p_status text default 'succeeded',p_note text default null,p_provider_reference text default null,p_idempotency_key text default null
)
returns uuid language plpgsql security definer set search_path=''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_sale public.sales%rowtype;
  v_payment_id uuid;
  v_existing public.payment_transactions%rowtype;
  v_net_paid numeric(14,2);
begin
  if v_actor is null or not public.has_organization_permission(p_organization_id,'payments.create') then
    raise exception 'Insufficient permissions' using errcode='42501';
  end if;
  if p_direction not in ('charge','refund') or p_method not in ('cash','bank_transfer','debit_card','credit_card','wallet','other')
     or p_status not in ('pending','succeeded') or p_amount is null or p_amount<=0 then
    raise exception 'Invalid payment details' using errcode='22023';
  end if;
  if p_provider_reference is not null and length(trim(p_provider_reference))>160 then
    raise exception 'Invalid provider reference' using errcode='22023';
  end if;
  if p_idempotency_key is not null and length(trim(p_idempotency_key)) not between 8 and 128 then
    raise exception 'Invalid idempotency key' using errcode='22023';
  end if;
  select * into v_sale from public.sales where id=p_sale_id and organization_id=p_organization_id for update;
  if not found then raise exception 'Sale not found' using errcode='P0002'; end if;
  if v_sale.status <> 'issued' then raise exception 'Sale is not active' using errcode='22023'; end if;

  if p_idempotency_key is not null then
    select * into v_existing from public.payment_transactions
      where organization_id=p_organization_id and idempotency_key=trim(p_idempotency_key);
    if found then
      if v_existing.sale_id<>p_sale_id or v_existing.direction<>p_direction or v_existing.method<>p_method
         or v_existing.amount<>p_amount or v_existing.status<>p_status then
        raise exception 'Idempotency key already used with different payment data' using errcode='23505';
      end if;
      return v_existing.id;
    end if;
  end if;

  if p_status='succeeded' then
    select coalesce(sum(case when direction='charge' then amount else -amount end),0)
      into v_net_paid from public.payment_transactions
      where organization_id=p_organization_id and sale_id=p_sale_id and status='succeeded';
    if p_direction='charge' and p_amount > v_sale.total-v_net_paid then
      raise exception 'Payment exceeds outstanding balance' using errcode='23514';
    elsif p_direction='refund' and p_amount > v_net_paid then
      raise exception 'Refund exceeds collected balance' using errcode='23514';
    end if;
  end if;

  insert into public.payment_transactions(
    organization_id,sale_id,direction,method,status,provider,provider_reference,idempotency_key,amount,currency,note,created_by,processed_at
  ) values (
    p_organization_id,p_sale_id,p_direction,p_method,p_status,'manual',nullif(trim(p_provider_reference),''),
    nullif(trim(p_idempotency_key),''),p_amount,v_sale.currency,nullif(left(trim(coalesce(p_note,'')),1000),''),v_actor,
    case when p_status='succeeded' then now() else null end
  ) returning id into v_payment_id;
  insert into public.sales_audit_log(organization_id,sale_id,payment_transaction_id,actor_user_id,event_type,new_value,note)
  values(p_organization_id,p_sale_id,v_payment_id,v_actor,'payment_recorded',p_direction||':'||p_status,
    nullif(left(trim(coalesce(p_note,'')),1000),''));
  return v_payment_id;
end;
$$;
revoke all on function public.record_payment(uuid,uuid,text,text,numeric,text,text,text,text) from public,anon;
grant execute on function public.record_payment(uuid,uuid,text,text,numeric,text,text,text,text) to authenticated;

create or replace function public.transition_payment_transaction(
  p_organization_id uuid,p_payment_id uuid,p_new_status text,p_note text default null
)
returns void language plpgsql security definer set search_path=''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_payment public.payment_transactions%rowtype;
  v_sale public.sales%rowtype;
  v_net_paid numeric(14,2);
begin
  if v_actor is null or not public.has_organization_permission(p_organization_id,'payments.update') then
    raise exception 'Insufficient permissions' using errcode='42501';
  end if;
  if p_new_status not in ('succeeded','failed','cancelled') then raise exception 'Invalid payment status' using errcode='22023'; end if;
  select * into v_payment from public.payment_transactions
    where id=p_payment_id and organization_id=p_organization_id for update;
  if not found then raise exception 'Payment not found' using errcode='P0002'; end if;
  if v_payment.status<>'pending' then raise exception 'Only pending payments can change status' using errcode='22023'; end if;
  select * into v_sale from public.sales where id=v_payment.sale_id and organization_id=p_organization_id for update;
  if not found or v_sale.status<>'issued' then raise exception 'Sale is not active' using errcode='22023'; end if;

  if p_new_status='succeeded' then
    select coalesce(sum(case when direction='charge' then amount else -amount end),0)
      into v_net_paid from public.payment_transactions
      where organization_id=p_organization_id and sale_id=v_payment.sale_id and status='succeeded';
    if v_payment.direction='charge' and v_payment.amount > v_sale.total-v_net_paid then
      raise exception 'Payment exceeds outstanding balance' using errcode='23514';
    elsif v_payment.direction='refund' and v_payment.amount > v_net_paid then
      raise exception 'Refund exceeds collected balance' using errcode='23514';
    end if;
  end if;

  update public.payment_transactions set status=p_new_status,
    processed_at=case when p_new_status='succeeded' then now() else processed_at end
    where id=p_payment_id and organization_id=p_organization_id;
  insert into public.sales_audit_log(organization_id,sale_id,payment_transaction_id,actor_user_id,event_type,old_value,new_value,note)
  values(p_organization_id,v_payment.sale_id,p_payment_id,v_actor,'payment_status_changed','pending',p_new_status,
    nullif(left(trim(coalesce(p_note,'')),1000),''));
end;
$$;
revoke all on function public.transition_payment_transaction(uuid,uuid,text,text) from public,anon;
grant execute on function public.transition_payment_transaction(uuid,uuid,text,text) to authenticated;

-- Staff can consult sales and payments; owners/admins inherit full access.
insert into public.organization_role_permissions(organization_id,role,permission_key)
select o.id,'staff',p.permission_key
from public.organizations o
cross join (values ('sales.read'),('payments.read')) p(permission_key)
on conflict (organization_id,role,permission_key) do nothing;
