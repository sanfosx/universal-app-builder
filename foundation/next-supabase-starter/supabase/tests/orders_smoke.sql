-- Run in Supabase SQL Editor as postgres. All fixture rows are rolled back.
begin;

do $$
declare
  v_org uuid;
  v_owner uuid;
  v_customer uuid;
  v_product uuid;
  v_order uuid;
  v_stock integer;
  v_total numeric(14,2);
  v_status text;
  v_movements integer;
begin
  select id into v_org from public.organizations where slug = 'universal-app-builder-demo';
  select id into v_owner from auth.users where email = 'sanfosx@gmail.com' limit 1;
  if v_org is null or v_owner is null then
    raise exception 'Demo organization or owner missing';
  end if;

  insert into public.customers(
    organization_id, customer_type, first_name, last_name, email, status, created_by
  ) values (
    v_org, 'individual', 'Orders', 'Smoke Test', 'orders-smoke@example.com', 'active', v_owner
  ) returning id into v_customer;

  insert into public.products(
    organization_id, product_type, name, slug, price, tax_rate, discount_rate,
    status, is_published, stock_quantity, created_by
  ) values (
    v_org, 'physical', 'Orders Smoke Product',
    'orders-smoke-' || substr(gen_random_uuid()::text,1,8),
    1000, 21, 10, 'active', false, 10, v_owner
  ) returning id into v_product;

  perform set_config('request.jwt.claim.sub', v_owner::text, true);
  v_order := public.create_order(
    v_org, v_customer,
    jsonb_build_array(jsonb_build_object('product_id',v_product,'quantity',2)),
    'pickup', '{}'::jsonb, 'SQL smoke test', 'ARS'
  );

  select total, status into v_total, v_status from public.orders where id = v_order;
  if v_total <> 2178 or v_status <> 'pending' then
    raise exception 'Unexpected order total/status: % / %', v_total, v_status;
  end if;

  perform public.transition_order(v_order,v_org,'confirmed','Confirmación de prueba');
  select stock_quantity into v_stock from public.products where id = v_product;
  if v_stock <> 8 then raise exception 'Expected stock 8 after confirmation; got %',v_stock; end if;

  perform public.transition_order(v_order,v_org,'cancelled','Cancelación de prueba');
  select stock_quantity into v_stock from public.products where id = v_product;
  if v_stock <> 10 then raise exception 'Expected stock restoration to 10; got %',v_stock; end if;

  select count(*) into v_movements from public.inventory_movements where order_id = v_order;
  if v_movements <> 2 then raise exception 'Expected outbound and return stock movements; got %',v_movements; end if;

  select status into v_status from public.orders where id = v_order;
  if v_status <> 'cancelled' then raise exception 'Order cancellation was not persisted'; end if;
end;
$$;

rollback;
