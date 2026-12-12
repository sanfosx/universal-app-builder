-- The combined public catalog policy now delegates to restricted boolean helpers.
drop policy if exists organizations_public_services_catalog_read on public.organizations;
