-- Keep legacy order payment status synchronized with the authoritative sales ledger.
create or replace function public.sync_order_payment_status_from_sale()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sale public.sales%rowtype;
  v_net_paid numeric(14,2);
  v_refunded numeric(14,2);
  v_status text;
begin
  select * into v_sale
  from public.sales
  where id=new.sale_id and organization_id=new.organization_id;
  if not found or v_sale.order_id is null then return new; end if;

  select
    coalesce(sum(case when status='succeeded' and direction='charge' then amount
                      when status='succeeded' and direction='refund' then -amount
                      else 0 end),0),
    coalesce(sum(case when status='succeeded' and direction='refund' then amount else 0 end),0)
  into v_net_paid,v_refunded
  from public.payment_transactions
  where organization_id=new.organization_id and sale_id=new.sale_id;

  v_status := case
    when v_sale.total > 0 and v_net_paid >= v_sale.total then 'paid'
    when v_net_paid > 0 then 'partial'
    when v_refunded > 0 then 'refunded'
    else 'unpaid'
  end;

  update public.orders
  set payment_status=v_status
  where id=v_sale.order_id and organization_id=v_sale.organization_id
    and payment_status is distinct from v_status;
  return new;
end;
$$;
revoke all on function public.sync_order_payment_status_from_sale() from public,anon,authenticated;

drop trigger if exists payment_transactions_sync_order_status on public.payment_transactions;
create trigger payment_transactions_sync_order_status
after insert or update of status on public.payment_transactions
for each row execute function public.sync_order_payment_status_from_sale();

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
  if v_order.payment_status <> 'unpaid' then
    raise exception 'Order has a legacy payment status; reconcile it before issuing a sale' using errcode='23514';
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
  if exists (
    select 1 from public.sales
    where organization_id=p_organization_id and order_id=p_order_id
  ) then
    raise exception 'Use the sales payment ledger for this order' using errcode='23514';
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
revoke all on function public.update_order_payment_status(uuid,uuid,text,text) from public,anon;
grant execute on function public.update_order_payment_status(uuid,uuid,text,text) to authenticated;
