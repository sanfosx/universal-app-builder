-- Services module: tenant-scoped services, categories, public listing and imagery.
create table public.service_categories (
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

create table public.services (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  category_id uuid,
  name text not null check (length(trim(name)) between 1 and 160),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  duration_minutes integer not null default 60 check (duration_minutes between 5 and 10080),
  price numeric(14,2) not null default 0 check (price >= 0),
  cost numeric(14,2) check (cost is null or cost >= 0),
  tax_rate numeric(5,2) not null default 0 check (tax_rate between 0 and 100),
  discount_rate numeric(5,2) not null default 0 check (discount_rate between 0 and 100),
  image_url text,
  status text not null default 'active' check (status in ('active','inactive')),
  is_published boolean not null default false,
  is_featured boolean not null default false,
  requires_booking boolean not null default true,
  buffer_before_minutes integer not null default 0 check (buffer_before_minutes between 0 and 1440),
  buffer_after_minutes integer not null default 0 check (buffer_after_minutes between 0 and 1440),
  capacity integer not null default 1 check (capacity between 1 and 10000),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint services_category_same_org foreign key (organization_id, category_id)
    references public.service_categories(organization_id, id),
  unique (organization_id, slug),
  unique (organization_id, id)
);

create index services_org_created_idx on public.services(organization_id, created_at desc)
  where archived_at is null;
create index services_org_category_idx on public.services(organization_id, category_id)
  where archived_at is null;
create index services_public_catalog_idx on public.services(organization_id, is_published, status)
  where archived_at is null;
create index services_created_by_idx on public.services(created_by);
create index service_categories_created_by_idx on public.service_categories(created_by);

create trigger service_categories_updated_at
before update on public.service_categories
for each row execute function public.set_products_updated_at();
create trigger services_updated_at
before update on public.services
for each row execute function public.set_products_updated_at();

alter table public.service_categories enable row level security;
alter table public.services enable row level security;
grant select, insert, update, delete on public.service_categories, public.services to authenticated;
revoke all on public.service_categories, public.services from anon;

create policy service_categories_read on public.service_categories
for select to authenticated
using (public.has_organization_permission(organization_id, 'services.read'));
create policy service_categories_create on public.service_categories
for insert to authenticated
with check (public.has_organization_permission(organization_id, 'services.create') and created_by = (select auth.uid()));
create policy service_categories_update on public.service_categories
for update to authenticated
using (public.has_organization_permission(organization_id, 'services.update'))
with check (public.has_organization_permission(organization_id, 'services.update'));
create policy service_categories_delete on public.service_categories
for delete to authenticated
using (public.has_organization_permission(organization_id, 'services.delete'));

create policy services_read on public.services
for select to authenticated
using (
  public.has_organization_permission(organization_id, 'services.read')
  or (is_published and status = 'active' and archived_at is null)
);
create policy services_create on public.services
for insert to authenticated
with check (public.has_organization_permission(organization_id, 'services.create') and created_by = (select auth.uid()));
create policy services_update on public.services
for update to authenticated
using (public.has_organization_permission(organization_id, 'services.update') and archived_at is null)
with check (public.has_organization_permission(organization_id, 'services.update'));
create policy services_delete on public.services
for delete to authenticated
using (public.has_organization_permission(organization_id, 'services.delete'));

grant select (id, organization_id, category_id, name, slug, description, duration_minutes,
  price, tax_rate, discount_rate, image_url, is_featured, status, is_published,
  requires_booking) on public.services to anon;
grant select (id, organization_id, name, slug, description, sort_order, is_active)
  on public.service_categories to anon;

create policy organizations_public_services_catalog_read on public.organizations
for select to anon
using (exists (
  select 1 from public.services s where s.organization_id = organizations.id
    and s.is_published = true and s.status = 'active' and s.archived_at is null
));
create policy services_public_catalog_read on public.services
for select to anon
using (is_published = true and status = 'active' and archived_at is null);
create policy service_categories_public_catalog_read on public.service_categories
for select to anon
using (
  is_active = true and exists (
    select 1 from public.services s
    where s.organization_id = service_categories.organization_id
      and s.category_id = service_categories.id
      and s.is_published = true and s.status = 'active' and s.archived_at is null
  )
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('service-images', 'service-images', true, 5242880,
  array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy service_images_public_read on storage.objects
for select to public using (bucket_id = 'service-images');
create policy service_images_org_insert on storage.objects
for insert to authenticated
with check (bucket_id = 'service-images'
  and public.has_organization_permission(
    case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      then ((storage.foldername(name))[1])::uuid else null end, 'services.update'));
create policy service_images_org_update on storage.objects
for update to authenticated
using (bucket_id = 'service-images'
  and public.has_organization_permission(
    case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      then ((storage.foldername(name))[1])::uuid else null end, 'services.update'))
with check (bucket_id = 'service-images'
  and public.has_organization_permission(
    case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{12}$'
      then ((storage.foldername(name))[1])::uuid else null end, 'services.update'));
create policy service_images_org_delete on storage.objects
for delete to authenticated
using (bucket_id = 'service-images'
  and public.has_organization_permission(
    case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{12}$'
      then ((storage.foldername(name))[1])::uuid else null end, 'services.update'));
