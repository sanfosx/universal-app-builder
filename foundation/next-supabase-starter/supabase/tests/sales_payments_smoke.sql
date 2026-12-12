-- Sales and payments smoke test. Run as postgres; all fixture rows are rolled back.
begin;

do $$
declare
  v_org uuid;
  v_owner uuid;
  v_customer uuid;
  v_product uuid;
  v_order uuid;
  v_sale uuid;
  v_sale_again uuid;
  v_payment uuid;
  v_pending uuid;
  v_stock integer;
  v_total numeric(14,2);
  v_paid numeric(14,2);
  v_due numeric(14,2);
  v_payment_status text;
  v_sale_status text;
  v_item_count integer;
  v_audit_count integer;
begin
  select id into v_org from public.organizations where slug='universal-app-builder-demo';
  select id into v_owner from auth.users where email='sanfosx@gmail.com' limit 1;
  if v_org is null or v_owner is null then raise exception 'Demo organization or owner missing'; end if;

  insert into public.customers(organization_id,customer_type,first_name,last_name,email,status,created_by)
  values(v_org,'individual','Sales','Smoke Test','sales-smoke@example.com','active',v_owner)
  returning id into v_customer;

  insert into public.products(organization_id,product_type,name,slug,price,tax_rate,discount_rate,status,is_published,stock_quantity,created_by)
  values(v_org,'physical','Sales Smoke Product','sales-smoke-'||substr(gen_random_uuid()::text,1,8),1000,21,10,'active',false,10,v_owner)
  returning id into v_product;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  v_order := public.create_order(
    v_org,v_customer,jsonb_build_array(jsonb_build_object('product_id',v_product,'quantity',2)),
    'pickup','{}'::jsonb,'Sales and payments SQL smoke test','ARS'
  );
  perform public.transition_order(v_order,v_org,'confirmed','Confirm order for sales smoke test');

  select stock_quantity into v_stock from public.products where id=v_product;
  if v_stock<>8 then raise exception 'Expected stock 8 after order confirmation; got %',v_stock; end if;

  v_sale := public.issue_sale_from_order(v_org,v_order);
  v_sale_again := public.issue_sale_from_order(v_org,v_order);
  if v_sale<>v_sale_again then raise exception 'Issuing the same order twice created duplicate sales'; end if;

  begin
    perform public.update_order_payment_status(v_order,v_org,'paid','Must be blocked after sale issuance');
    raise exception 'Legacy order payment status override was not blocked';
  exception when check_violation then
    null;
  end;

  select total into v_total from public.sales where id=v_sale;
  if v_total<>2178 then raise exception 'Unexpected sale total: %',v_total; end if;
  select count(*) into v_item_count from public.sale_items where sale_id=v_sale;
  if v_item_count<>1 then raise exception 'Expected one sale item; got %',v_item_count; end if;

  v_payment := public.record_payment(v_org,v_sale,'charge','cash',1000,'succeeded','Initial payment',null,'sales-smoke-charge-001');
  select payment_status into v_payment_status from public.orders where id=v_order;
  if v_payment_status<>'partial' then raise exception 'Expected order payment status partial; got %',v_payment_status; end if;
  if v_payment<>public.record_payment(v_org,v_sale,'charge','cash',1000,'succeeded','Initial payment',null,'sales-smoke-charge-001') then
    raise exception 'Payment idempotency key did not return the original transaction';
  end if;

  v_pending := public.record_payment(v_org,v_sale,'charge','bank_transfer',1178,'pending','Transfer awaiting verification',null,'sales-smoke-charge-002');
  perform public.transition_payment_transaction(v_org,v_pending,'succeeded','Transfer verified');
  select payment_status into v_payment_status from public.orders where id=v_order;
  if v_payment_status<>'paid' then raise exception 'Expected order payment status paid; got %',v_payment_status; end if;

  perform public.record_payment(v_org,v_sale,'refund','cash',500,'succeeded','Partial refund completed',null,'sales-smoke-refund-001');
  v_pending := public.record_payment(v_org,v_sale,'refund','bank_transfer',1678,'pending','Refund awaiting completion',null,'sales-smoke-refund-002');
  perform public.transition_payment_transaction(v_org,v_pending,'succeeded','Refund completed');

  select net_paid,balance_due,payment_status into v_paid,v_due,v_payment_status
  from public.sale_payment_summary where sale_id=v_sale;
  if v_paid<>0 or v_due<>2178 or v_payment_status<>'refunded' then
    raise exception 'Unexpected payment summary: paid %, due %, status %',v_paid,v_due,v_payment_status;
  end if;
  select payment_status into v_payment_status from public.orders where id=v_order;
  if v_payment_status<>'refunded' then
    raise exception 'Order payment status did not synchronize from ledger: %',v_payment_status;
  end if;

  perform public.void_sale(v_org,v_sale,'Smoke test complete');
  select status into v_sale_status from public.sales where id=v_sale;
  if v_sale_status<>'voided' then raise exception 'Sale was not voided'; end if;

  perform public.transition_order(v_order,v_org,'cancelled','Restore test stock');
  select stock_quantity into v_stock from public.products where id=v_product;
  if v_stock<>10 then raise exception 'Expected stock restored to 10; got %',v_stock; end if;

  select count(*) into v_audit_count from public.sales_audit_log where sale_id=v_sale;
  if v_audit_count<6 then raise exception 'Expected at least six sales/payment audit events; got %',v_audit_count; end if;
end;
$$;

rollback;
