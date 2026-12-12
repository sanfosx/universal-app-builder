-- Products module: tenant-scoped catalog, categories, variants and public imagery.
create table public.product_categories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, slug),
  unique (organization_id, id)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  category_id uuid,
  product_type text not null default 'physical' check (product_type in ('physical','digital')),
  name text not null check (length(trim(name)) between 1 and 160),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  sku text,
  barcode text,
  price numeric(14,2) not null default 0 check (price >= 0),
  cost numeric(14,2) check (cost is null or cost >= 0),
  tax_rate numeric(5,2) not null default 0 check (tax_rate between 0 and 100),
  discount_rate numeric(5,2) not null default 0 check (discount_rate between 0 and 100),
  image_url text,
  status text not null default 'active' check (status in ('active','inactive')),
  is_published boolean not null default false,
  is_featured boolean not null default false,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint products_category_same_org foreign key (organization_id, category_id)
    references public.product_categories(organization_id, id),
  unique (organization_id, slug),
  unique (organization_id, id)
);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  product_id uuid not null,
  name text not null check (length(trim(name)) between 1 and 120),
  sku text,
  attributes jsonb not null default '{}'::jsonb check (jsonb_typeof(attributes) = 'object'),
  price_override numeric(14,2) check (price_override is null or price_override >= 0),
  stock_quantity integer check (stock_quantity is null or stock_quantity >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_variants_product_same_org foreign key (organization_id, product_id)
    references public.products(organization_id, id) on delete cascade,
  unique (organization_id, product_id, name)
);

create unique index products_org_sku_unique
  on public.products(organization_id, sku)
  where sku is not null and archived_at is null;
create index products_org_created_idx
  on public.products(organization_id, created_at desc)
  where archived_at is null;
create index products_org_category_idx
  on public.products(organization_id, category_id)
  where archived_at is null;
create index products_public_catalog_idx
  on public.products(organization_id, is_published, status)
  where archived_at is null;
create unique index product_variants_org_sku_unique
  on public.product_variants(organization_id, sku) where sku is not null;

create or replace function public.set_products_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger product_categories_updated_at
before update on public.product_categories
for each row execute function public.set_products_updated_at();
create trigger products_updated_at
before update on public.products
for each row execute function public.set_products_updated_at();
create trigger product_variants_updated_at
before update on public.product_variants
for each row execute function public.set_products_updated_at();

alter table public.product_categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;

grant select, insert, update, delete on public.product_categories, public.products, public.product_variants to authenticated;
revoke all on public.product_categories, public.products, public.product_variants from anon;

create policy product_categories_read on public.product_categories
for select to authenticated
using (public.has_organization_permission(organization_id, 'products.read'));
create policy product_categories_create on public.product_categories
for insert to authenticated
with check (public.has_organization_permission(organization_id, 'products.create') and created_by = (select auth.uid()));
create policy product_categories_update on public.product_categories
for update to authenticated
using (public.has_organization_permission(organization_id, 'products.update'))
with check (public.has_organization_permission(organization_id, 'products.update'));
create policy product_categories_delete on public.product_categories
for delete to authenticated
using (public.has_organization_permission(organization_id, 'products.delete'));

create policy products_read on public.products
for select to authenticated
using (
  public.has_organization_permission(organization_id, 'products.read')
  or (is_published and status = 'active' and archived_at is null)
);
create policy products_create on public.products
for insert to authenticated
with check (public.has_organization_permission(organization_id, 'products.create') and created_by = (select auth.uid()));
create policy products_update on public.products
for update to authenticated
using (public.has_organization_permission(organization_id, 'products.update') and archived_at is null)
with check (public.has_organization_permission(organization_id, 'products.update'));
create policy products_delete on public.products
for delete to authenticated
using (public.has_organization_permission(organization_id, 'products.delete'));

create policy product_variants_read on public.product_variants
for select to authenticated
using (public.has_organization_permission(organization_id, 'products.read'));
create policy product_variants_create on public.product_variants
for insert to authenticated
with check (public.has_organization_permission(organization_id, 'products.create'));
create policy product_variants_update on public.product_variants
for update to authenticated
using (public.has_organization_permission(organization_id, 'products.update'))
with check (public.has_organization_permission(organization_id, 'products.update'));
create policy product_variants_delete on public.product_variants
for delete to authenticated
using (public.has_organization_permission(organization_id, 'products.delete'));

-- Bucket público para lectura de imágenes; la escritura sigue limitada por organización.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy product_images_public_read on storage.objects
for select to public using (bucket_id = 'product-images');
create policy product_images_org_insert on storage.objects
for insert to authenticated
with check (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
  and public.has_organization_permission(
    case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      then ((storage.foldername(name))[1])::uuid else null end,
    'products.update'
  )
);
create policy product_images_org_update on storage.objects
for update to authenticated
using (
  bucket_id = 'product-images'
  and public.has_organization_permission(
    case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      then ((storage.foldername(name))[1])::uuid else null end,
    'products.update'
  )
)
with check (
  bucket_id = 'product-images'
  and public.has_organization_permission(
    case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      then ((storage.foldername(name))[1])::uuid else null end,
    'products.update'
  )
);
create policy product_images_org_delete on storage.objects
for delete to authenticated
using (
  bucket_id = 'product-images'
  and public.has_organization_permission(
    case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      then ((storage.foldername(name))[1])::uuid else null end,
    'products.update'
  )
);
