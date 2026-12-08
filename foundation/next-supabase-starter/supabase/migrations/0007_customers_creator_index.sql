-- Cover customer creator foreign key and retain query performance at scale.
create index customers_created_by_idx on public.customers (created_by);
