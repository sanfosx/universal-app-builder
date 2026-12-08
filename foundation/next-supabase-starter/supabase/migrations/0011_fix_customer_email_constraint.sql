alter table public.customers drop constraint if exists customers_email_format;
alter table public.customers add constraint customers_email_format
check (email is null or email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$');
