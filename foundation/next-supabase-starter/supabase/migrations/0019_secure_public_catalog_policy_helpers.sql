-- Safe public catalog policy helpers: reveal only a boolean, never internal columns.
create or replace function public.has_public_products_catalog(p_organization_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.products p
    where p.organization_id = p_organization_id
      and p.is_published = true and p.status = 'active' and p.archived_at is null
  );
$$;

create or replace function public.has_public_product_category(p_organization_id uuid, p_category_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.products p
    where p.organization_id = p_organization_id and p.category_id = p_category_id
      and p.is_published = true and p.status = 'active' and p.archived_at is null
  );
$$;

create or replace function public.has_public_services_catalog(p_organization_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.services s
    where s.organization_id = p_organization_id
      and s.is_published = true and s.status = 'active' and s.archived_at is null
  );
$$;

create or replace function public.has_public_service_category(p_organization_id uuid, p_category_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.services s
    where s.organization_id = p_organization_id and s.category_id = p_category_id
      and s.is_published = true and s.status = 'active' and s.archived_at is null
  );
$$;

revoke all on function public.has_public_products_catalog(uuid) from public;
revoke all on function public.has_public_product_category(uuid, uuid) from public;
revoke all on function public.has_public_services_catalog(uuid) from public;
revoke all on function public.has_public_service_category(uuid, uuid) from public;
grant execute on function public.has_public_products_catalog(uuid) to anon;
grant execute on function public.has_public_product_category(uuid, uuid) to anon;
grant execute on function public.has_public_services_catalog(uuid) to anon;
grant execute on function public.has_public_service_category(uuid, uuid) to anon;

drop policy organizations_public_catalog_read on public.organizations;
create policy organizations_public_catalog_read on public.organizations
for select to anon
using (
  public.has_public_products_catalog(id)
  or public.has_public_services_catalog(id)
);

drop policy product_categories_public_catalog_read on public.product_categories;
create policy product_categories_public_catalog_read on public.product_categories
for select to anon
using (is_active = true and public.has_public_product_category(organization_id, id));

drop policy service_categories_public_catalog_read on public.service_categories;
create policy service_categories_public_catalog_read on public.service_categories
for select to anon
using (is_active = true and public.has_public_service_category(organization_id, id));
