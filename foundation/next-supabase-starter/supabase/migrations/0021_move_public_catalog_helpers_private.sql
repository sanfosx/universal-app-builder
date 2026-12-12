-- Move internal boolean predicates out of the exposed public API schema.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon;

alter function public.has_public_products_catalog(uuid) set schema private;
alter function public.has_public_product_category(uuid, uuid) set schema private;
alter function public.has_public_services_catalog(uuid) set schema private;
alter function public.has_public_service_category(uuid, uuid) set schema private;

revoke all on function private.has_public_products_catalog(uuid) from public;
revoke all on function private.has_public_product_category(uuid, uuid) from public;
revoke all on function private.has_public_services_catalog(uuid) from public;
revoke all on function private.has_public_service_category(uuid, uuid) from public;

grant execute on function private.has_public_products_catalog(uuid) to anon;
grant execute on function private.has_public_product_category(uuid, uuid) to anon;
grant execute on function private.has_public_services_catalog(uuid) to anon;
grant execute on function private.has_public_service_category(uuid, uuid) to anon;
