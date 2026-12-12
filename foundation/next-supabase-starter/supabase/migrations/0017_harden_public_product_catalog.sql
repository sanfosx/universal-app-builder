-- Restrict anonymous catalog grants to the exact fields rendered publicly.
revoke select on public.products, public.product_categories from anon;
grant select (id, organization_id, category_id, name, slug, description, price, image_url,
  is_featured, status, is_published, archived_at) on public.products to anon;
grant select (id, organization_id, name, slug, description, sort_order, is_active)
  on public.product_categories to anon;

-- Cover frequently joined foreign keys used by tenant-scoped queries.
create index if not exists products_created_by_idx on public.products(created_by);
create index if not exists product_categories_created_by_idx on public.product_categories(created_by);
create index if not exists product_variants_org_product_idx
  on public.product_variants(organization_id, product_id);
