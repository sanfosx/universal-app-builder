-- RLS and direct privilege smoke test. Run as postgres; no data is written.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);

do $$
declare
  v_sales bigint;
  v_items bigint;
  v_payments bigint;
  v_summary bigint;
begin
  select count(*) into v_sales from public.sales;
  select count(*) into v_items from public.sale_items;
  select count(*) into v_payments from public.payment_transactions;
  select count(*) into v_summary from public.sale_payment_summary;

  if v_sales<>0 or v_items<>0 or v_payments<>0 or v_summary<>0 then
    raise exception 'Non-member can read sales data: sales %, items %, payments %, summary %',
      v_sales,v_items,v_payments,v_summary;
  end if;
  if has_table_privilege('authenticated','public.sales','INSERT')
     or has_table_privilege('authenticated','public.payment_transactions','UPDATE')
     or has_table_privilege('anon','public.sales','SELECT')
     or has_table_privilege('anon','public.payment_transactions','SELECT') then
    raise exception 'Unexpected direct table privilege';
  end if;
  if has_function_privilege('anon','public.issue_sale_from_order(uuid,uuid)','EXECUTE')
     or has_function_privilege('anon','public.record_payment(uuid,uuid,text,text,numeric,text,text,text,text)','EXECUTE') then
    raise exception 'Anonymous role can execute sales/payment RPC';
  end if;
end;
$$;
rollback;
