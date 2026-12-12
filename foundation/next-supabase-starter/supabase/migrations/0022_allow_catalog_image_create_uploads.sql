-- Allow users with create permission to upload a new catalog image before creating the record.
drop policy product_images_org_insert on storage.objects;
create policy product_images_org_insert on storage.objects
for insert to authenticated
with check (
  bucket_id = 'product-images'
  and public.has_organization_permission(
    case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      then ((storage.foldername(name))[1])::uuid else null end,
    'products.create'
  )
  or (
    bucket_id = 'product-images'
    and public.has_organization_permission(
      case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
        then ((storage.foldername(name))[1])::uuid else null end,
      'products.update'
    )
  )
);

drop policy service_images_org_insert on storage.objects;
create policy service_images_org_insert on storage.objects
for insert to authenticated
with check (
  bucket_id = 'service-images'
  and public.has_organization_permission(
    case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      then ((storage.foldername(name))[1])::uuid else null end,
    'services.create'
  )
  or (
    bucket_id = 'service-images'
    and public.has_organization_permission(
      case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
        then ((storage.foldername(name))[1])::uuid else null end,
      'services.update'
    )
  )
);
