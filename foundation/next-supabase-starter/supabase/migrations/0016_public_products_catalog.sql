-- Public read-only catalog. Only explicitly published, active and non-archived products are exposed.
grant select (id, name, slug) on public.organizations to anon;
grant select on public.products, public.product_categories to anon;

create policy organizations_public_catalog_read on public.organizations
for select to anon
using (exists (
  select 1 from public.products p
  where p.organization_id = organizations.id
    and p.is_published = true and p.status = 'active' and p.archived_at is null
));

create policy products_public_catalog_read on public.products
for select to anon
using (is_published = true and status = 'active' and archived_at is null);

create policy product_categories_public_catalog_read on public.product_categories
for select to anon
using (
  is_active = true
  and exists (
    select 1 from public.products p
    where p.organization_id = product_categories.organization_id
      and p.category_id = product_categories.id
      and p.is_published = true and p.status = 'active' and p.archived_at is null
  )
);
