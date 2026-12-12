-- Orders module: tenant-scoped orders, immutable item snapshots, status history and stock ledger.
alter table public.products
  add column if not exists stock_quantity integer
  check (stock_quantity is null or stock_quantity >= 0);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  order_number text not null,
  customer_id uuid references public.customers(id) on delete set null,
  customer_user_id uuid references auth.users(id) on delete set null,
  customer_name text not null check (length(trim(customer_name)) between 2 and 160),
  customer_email text,
  customer_phone text,
  status text not null default 'pending'
    check (status in ('pending','confirmed','processing','ready','completed','cancelled')),
  payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid','partial','paid','refunded')),
  fulfillment_type text not null default 'pickup'
    check (fulfillment_type in ('pickup','delivery','digital','none')),
  shipping_address jsonb not null default '{}'::jsonb
    check (jsonb_typeof(shipping_address) = 'object'),
  currency char(3) not null default 'ARS' check (currency ~ '^[A-Z]{3}$'),
  subtotal numeric(14,2) not null default 0 check (subtotal >= 0),
  discount_total numeric(14,2) not null default 0 check (discount_total >= 0),
  tax_total numeric(14,2) not null default 0 check (tax_total >= 0),
  shipping_total numeric(14,2) not null default 0 check (shipping_total >= 0),
  total numeric(14,2) not null default 0 check (total >= 0),
  notes text,
  inventory_deducted boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, order_number)
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  order_id uuid not null,
  product_id uuid not null references public.products(id) on delete restrict,
  variant_id uuid references public.product_variants(id) on delete restrict,
  product_name text not null,
  variant_name text,
  sku text,
  quantity integer not null check (quantity between 1 and 100000),
  unit_price numeric(14,2) not null check (unit_price >= 0),
  discount_rate numeric(5,2) not null default 0 check (discount_rate between 0 and 100),
  tax_rate numeric(5,2) not null default 0 check (tax_rate between 0 and 100),
  line_subtotal numeric(14,2) not null check (line_subtotal >= 0),
  line_discount numeric(14,2) not null check (line_discount >= 0),
  line_tax numeric(14,2) not null check (line_tax >= 0),
  line_total numeric(14,2) not null check (line_total >= 0),
  created_at timestamptz not null default now(),
  constraint order_items_order_same_org foreign key (organization_id, order_id)
    references public.orders(organization_id, id) on delete cascade
);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  order_id uuid not null,
  actor_user_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in ('created','status_changed','payment_updated')),
  old_value text,
  new_value text,
  note text,
  created_at timestamptz not null default now(),
  foreign key (organization_id, order_id)
    references public.orders(organization_id, id) on delete cascade
);

create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  order_id uuid,
  order_item_id uuid references public.order_items(id) on delete set null,
  product_id uuid not null references public.products(id) on delete restrict,
  variant_id uuid references public.product_variants(id) on delete restrict,
  movement_type text not null check (movement_type in ('order_out','order_return','adjustment_in','adjustment_out')),
  quantity integer not null check (quantity > 0),
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (organization_id, order_id)
    references public.orders(organization_id, id) on delete restrict
);

create index orders_org_created_idx on public.orders(organization_id, created_at desc);
create index orders_org_status_idx on public.orders(organization_id, status, created_at desc);
create index orders_customer_idx on public.orders(customer_user_id, created_at desc)
  where customer_user_id is not null;
create index order_items_order_idx on public.order_items(organization_id, order_id);
create index order_history_order_idx on public.order_status_history(organization_id, order_id, created_at desc);
create index inventory_movements_product_idx on public.inventory_movements(organization_id, product_id, created_at desc);

create or replace function public.set_orders_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger orders_updated_at before update on public.orders
for each row execute function public.set_orders_updated_at();

alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.inventory_movements enable row level security;

grant select on public.orders, public.order_items, public.order_status_history, public.inventory_movements to authenticated;
revoke all on public.orders, public.order_items, public.order_status_history, public.inventory_movements from anon;
revoke insert, update, delete on public.orders, public.order_items, public.order_status_history, public.inventory_movements from authenticated, anon;

create policy orders_read on public.orders
for select to authenticated
using (
  public.has_organization_permission(organization_id, 'orders.read')
  or customer_user_id = (select auth.uid())
);

create policy order_items_read on public.order_items
for select to authenticated
using (
  exists (
    select 1 from public.orders o
    where o.id = order_items.order_id and o.organization_id = order_items.organization_id
      and (
        public.has_organization_permission(o.organization_id, 'orders.read')
        or o.customer_user_id = (select auth.uid())
      )
  )
);

create policy order_history_read on public.order_status_history
for select to authenticated
using (
  exists (
    select 1 from public.orders o
    where o.id = order_status_history.order_id and o.organization_id = order_status_history.organization_id
      and (
        public.has_organization_permission(o.organization_id, 'orders.read')
        or o.customer_user_id = (select auth.uid())
      )
  )
);

create policy inventory_movements_read on public.inventory_movements
for select to authenticated
using (public.has_organization_permission(organization_id, 'inventory.read')
  or public.has_organization_permission(organization_id, 'orders.read'));

-- Server-side order creation. Prices and tax values are read from the catalog, never trusted from the browser.
create or replace function public.create_order(
  p_organization_id uuid,
  p_customer_id uuid,
  p_items jsonb,
  p_fulfillment_type text default 'pickup',
  p_shipping_address jsonb default '{}'::jsonb,
  p_notes text default null,
  p_currency text default 'ARS'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_customer record;
  v_order_id uuid := gen_random_uuid();
  v_order_number text := 'PED-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  v_item jsonb;
  v_product record;
  v_variant record;
  v_quantity integer;
  v_unit_price numeric(14,2);
  v_subtotal numeric(14,2) := 0;
  v_discount numeric(14,2) := 0;
  v_tax numeric(14,2) := 0;
  v_total numeric(14,2) := 0;
  v_line_subtotal numeric(14,2);
  v_line_discount numeric(14,2);
  v_line_tax numeric(14,2);
  v_line_total numeric(14,2);
  v_sku text;
  v_variant_name text;
begin
  if v_actor is null or not public.has_organization_permission(p_organization_id, 'orders.create') then
    raise exception 'Insufficient permissions' using errcode = '42501';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 100 then
    raise exception 'Invalid order items' using errcode = '22023';
  end if;
  if p_fulfillment_type not in ('pickup','delivery','digital','none')
     or p_currency !~ '^[A-Z]{3}$'
     or (p_shipping_address is not null and jsonb_typeof(p_shipping_address) <> 'object') then
    raise exception 'Invalid order details' using errcode = '22023';
  end if;

  select c.id, c.linked_user_id,
    case when c.customer_type = 'company' then c.company_name
      else trim(coalesce(c.first_name,'') || ' ' || coalesce(c.last_name,'')) end as full_name,
    c.email, c.phone
  into v_customer
  from public.customers c
  where c.id = p_customer_id and c.organization_id = p_organization_id
    and c.archived_at is null and c.status = 'active'
  for share;
  if not found then raise exception 'Customer not found' using errcode = '23503'; end if;

  insert into public.orders (
    id, organization_id, order_number, customer_id, customer_user_id,
    customer_name, customer_email, customer_phone, fulfillment_type,
    shipping_address, currency, notes, created_by
  ) values (
    v_order_id, p_organization_id, v_order_number, v_customer.id, v_customer.linked_user_id,
    v_customer.full_name, v_customer.email, v_customer.phone, p_fulfillment_type,
    coalesce(p_shipping_address, '{}'::jsonb), p_currency, nullif(left(trim(coalesce(p_notes,'')),2000),''), v_actor
  );

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    if (v_item->>'product_id') is null or (v_item->>'quantity') !~ '^[0-9]+$' then
      raise exception 'Invalid order item' using errcode = '22023';
    end if;
    v_quantity := (v_item->>'quantity')::integer;
    if v_quantity < 1 or v_quantity > 100000 then
      raise exception 'Invalid item quantity' using errcode = '22023';
    end if;

    select p.id, p.name, p.sku, p.price, p.tax_rate, p.discount_rate,
      p.status, p.archived_at
    into v_product
    from public.products p
    where p.id = (v_item->>'product_id')::uuid
      and p.organization_id = p_organization_id
      and p.status = 'active' and p.archived_at is null
    for share;
    if not found then raise exception 'Product unavailable' using errcode = '23503'; end if;

    v_variant_name := null;
    v_sku := v_product.sku;
    v_unit_price := v_product.price;
    if nullif(v_item->>'variant_id','') is not null then
      select pv.id, pv.name, pv.sku, pv.price_override, pv.is_active
      into v_variant
      from public.product_variants pv
      where pv.id = (v_item->>'variant_id')::uuid
        and pv.product_id = v_product.id
        and pv.organization_id = p_organization_id
        and pv.is_active
      for share;
      if not found then raise exception 'Product variant unavailable' using errcode = '23503'; end if;
      v_variant_name := v_variant.name;
      v_sku := coalesce(v_variant.sku, v_sku);
      v_unit_price := coalesce(v_variant.price_override, v_unit_price);
    end if;

    v_line_subtotal := round(v_unit_price * v_quantity, 2);
    v_line_discount := round(v_line_subtotal * v_product.discount_rate / 100, 2);
    v_line_tax := round((v_line_subtotal - v_line_discount) * v_product.tax_rate / 100, 2);
    v_line_total := v_line_subtotal - v_line_discount + v_line_tax;

    insert into public.order_items (
      organization_id, order_id, product_id, variant_id, product_name, variant_name, sku,
      quantity, unit_price, discount_rate, tax_rate, line_subtotal, line_discount, line_tax, line_total
    ) values (
      p_organization_id, v_order_id, v_product.id,
      nullif(v_item->>'variant_id','')::uuid, v_product.name, v_variant_name, v_sku,
      v_quantity, v_unit_price, v_product.discount_rate, v_product.tax_rate,
      v_line_subtotal, v_line_discount, v_line_tax, v_line_total
    );

    v_subtotal := v_subtotal + v_line_subtotal;
    v_discount := v_discount + v_line_discount;
    v_tax := v_tax + v_line_tax;
    v_total := v_total + v_line_total;
  end loop;

  update public.orders set subtotal = v_subtotal, discount_total = v_discount,
    tax_total = v_tax, total = v_total where id = v_order_id;

  insert into public.order_status_history(
    organization_id, order_id, actor_user_id, event_type, new_value
  ) values (p_organization_id, v_order_id, v_actor, 'created', 'pending');

  return v_order_id;
end;
$$;

revoke all on function public.create_order(uuid,uuid,jsonb,text,jsonb,text,text) from public, anon;
grant execute on function public.create_order(uuid,uuid,jsonb,text,jsonb,text,text) to authenticated;

create or replace function public.transition_order(
  p_order_id uuid,
  p_organization_id uuid,
  p_new_status text,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_order public.orders%rowtype;
  v_item record;
  v_stock integer;
  v_old_status text;
begin
  if v_actor is null or not public.has_organization_permission(p_organization_id, 'orders.update') then
    raise exception 'Insufficient permissions' using errcode = '42501';
  end if;
  if p_new_status not in ('confirmed','processing','ready','completed','cancelled') then
    raise exception 'Invalid order status' using errcode = '22023';
  end if;

  select * into v_order from public.orders
  where id = p_order_id and organization_id = p_organization_id
  for update;
  if not found then raise exception 'Order not found' using errcode = 'P0002'; end if;

  v_old_status := v_order.status;
  if not (
    (v_old_status = 'pending' and p_new_status in ('confirmed','cancelled')) or
    (v_old_status = 'confirmed' and p_new_status in ('processing','cancelled')) or
    (v_old_status = 'processing' and p_new_status in ('ready','completed')) or
    (v_old_status = 'ready' and p_new_status = 'completed')
  ) then
    raise exception 'Invalid order status transition' using errcode = '22023';
  end if;

  if p_new_status = 'confirmed' then
    for v_item in
      select oi.id, oi.product_id, oi.variant_id, oi.quantity
      from public.order_items oi
      where oi.organization_id = p_organization_id and oi.order_id = p_order_id
      order by oi.product_id, oi.variant_id
    loop
      if v_item.variant_id is not null then
        select stock_quantity into v_stock from public.product_variants
        where id = v_item.variant_id and organization_id = p_organization_id
        for update;
        if v_stock is not null then
          if v_stock < v_item.quantity then
            raise exception 'Insufficient stock for order item %', v_item.id using errcode = '23514';
          end if;
          update public.product_variants set stock_quantity = stock_quantity - v_item.quantity
          where id = v_item.variant_id and organization_id = p_organization_id;
          insert into public.inventory_movements(
            organization_id, order_id, order_item_id, product_id, variant_id,
            movement_type, quantity, note, created_by
          ) values (p_organization_id,p_order_id,v_item.id,v_item.product_id,v_item.variant_id,
            'order_out',v_item.quantity,'Reserva de stock al confirmar pedido',v_actor);
        end if;
      else
        select stock_quantity into v_stock from public.products
        where id = v_item.product_id and organization_id = p_organization_id
        for update;
        if v_stock is not null then
          if v_stock < v_item.quantity then
            raise exception 'Insufficient stock for order item %', v_item.id using errcode = '23514';
          end if;
          update public.products set stock_quantity = stock_quantity - v_item.quantity
          where id = v_item.product_id and organization_id = p_organization_id;
          insert into public.inventory_movements(
            organization_id, order_id, order_item_id, product_id, movement_type, quantity, note, created_by
          ) values (p_organization_id,p_order_id,v_item.id,v_item.product_id,
            'order_out',v_item.quantity,'Reserva de stock al confirmar pedido',v_actor);
        end if;
      end if;
    end loop;
    update public.orders set inventory_deducted = true where id = p_order_id;
  elsif p_new_status = 'cancelled' and v_order.inventory_deducted then
    for v_item in
      select oi.id, oi.product_id, oi.variant_id, oi.quantity
      from public.order_items oi
      where oi.organization_id = p_organization_id and oi.order_id = p_order_id
      order by oi.product_id, oi.variant_id
    loop
      if v_item.variant_id is not null then
        update public.product_variants set stock_quantity = stock_quantity + v_item.quantity
        where id = v_item.variant_id and organization_id = p_organization_id and stock_quantity is not null;
        if found then
          insert into public.inventory_movements(
            organization_id, order_id, order_item_id, product_id, variant_id,
            movement_type, quantity, note, created_by
          ) values (p_organization_id,p_order_id,v_item.id,v_item.product_id,v_item.variant_id,
            'order_return',v_item.quantity,'Devolución de stock por cancelación',v_actor);
        end if;
      else
        update public.products set stock_quantity = stock_quantity + v_item.quantity
        where id = v_item.product_id and organization_id = p_organization_id and stock_quantity is not null;
        if found then
          insert into public.inventory_movements(
            organization_id, order_id, order_item_id, product_id,
            movement_type, quantity, note, created_by
          ) values (p_organization_id,p_order_id,v_item.id,v_item.product_id,
            'order_return',v_item.quantity,'Devolución de stock por cancelación',v_actor);
        end if;
      end if;
    end loop;
    update public.orders set inventory_deducted = false where id = p_order_id;
  end if;

  update public.orders set status = p_new_status where id = p_order_id;
  insert into public.order_status_history(
    organization_id, order_id, actor_user_id, event_type, old_value, new_value, note
  ) values (
    p_organization_id, p_order_id, v_actor, 'status_changed', v_old_status,
    p_new_status, nullif(left(trim(coalesce(p_note,'')),1000),'')
  );
end;
$$;

revoke all on function public.transition_order(uuid,uuid,text,text) from public, anon;
grant execute on function public.transition_order(uuid,uuid,text,text) to authenticated;

create or replace function public.update_order_payment_status(
  p_order_id uuid,
  p_organization_id uuid,
  p_payment_status text,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_old text;
begin
  if v_actor is null or not public.has_organization_permission(p_organization_id, 'orders.update') then
    raise exception 'Insufficient permissions' using errcode = '42501';
  end if;
  if p_payment_status not in ('unpaid','partial','paid','refunded') then
    raise exception 'Invalid payment status' using errcode = '22023';
  end if;
  select payment_status into v_old from public.orders
  where id = p_order_id and organization_id = p_organization_id for update;
  if not found then raise exception 'Order not found' using errcode = 'P0002'; end if;
  update public.orders set payment_status = p_payment_status
  where id = p_order_id and organization_id = p_organization_id;
  insert into public.order_status_history(
    organization_id, order_id, actor_user_id, event_type, old_value, new_value, note
  ) values (
    p_organization_id,p_order_id,v_actor,'payment_updated',v_old,p_payment_status,
    nullif(left(trim(coalesce(p_note,'')),1000),'')
  );
end;
$$;

revoke all on function public.update_order_payment_status(uuid,uuid,text,text) from public, anon;
grant execute on function public.update_order_payment_status(uuid,uuid,text,text) to authenticated;

-- Default staff access is explicit; owner/admin inherit all permissions.
insert into public.organization_role_permissions(organization_id, role, permission_key)
select o.id, 'staff', p.permission_key
from public.organizations o
cross join (values ('orders.read'),('orders.create'),('orders.update'),('inventory.read')) p(permission_key)
on conflict (organization_id, role, permission_key) do nothing;
