# Módulo Servicios

<badge>Disponible en la foundation</badge>

## Alcance implementado en la foundation

- Servicios por organización con RLS y RBAC.
- Categorías con alta, edición y desactivación lógica.
- Nombre, descripción, duración, precio, costo interno, impuesto y descuento.
- Estado activo/inactivo, publicación y destacado.
- Reglas operativas: requiere turno, margen previo/posterior y capacidad simultánea.
- Imagen por URL o carga a Supabase Storage en el bucket `service-images`.
- Archivado lógico.
- Búsqueda por nombre y filtros por estado/categoría.
- Catálogo público por organización en `/services/{organizationSlug}`.

## Rutas

- Administración: `/dashboard/services`
- Catálogo público: `/services/{organizationSlug}`

## Migración

- `supabase/migrations/0018_services_module.sql`: tablas, RBAC, RLS, Storage y catálogo público.
- `0019_secure_public_catalog_policy_helpers.sql`: funciones booleanas seguras para las políticas públicas de organizaciones y categorías.
- `0020_remove_legacy_services_org_policy.sql`: elimina una política redundante que requería permisos de tabla completos.
- `0021_move_public_catalog_helpers_private.sql`: mueve los predicados internos al esquema privado y reduce la superficie RPC pública.
- `0022_allow_catalog_image_create_uploads.sql`: permite cargar imágenes con permiso de alta o actualización.

## Permisos

- `services.read`
- `services.create`
- `services.update`
- `services.delete`

Owner/admin heredan permisos; otros roles requieren asignación explícita. Las acciones del servidor validan permisos y las tablas aplican RLS.

## Seguridad pública

- Solo servicios activos, publicados y no archivados son visibles anónimamente.
- El rol anon tiene lectura de columnas comerciales públicas; no tiene permiso sobre `cost` ni `created_by`.
- Carga de imágenes limitada a carpeta de organización y permiso `services.update`.

## Estado de validación

- Migración aplicada al proyecto Supabase dedicado.
- Tablas y políticas RLS verificadas.
- Datos demo: 2 categorías, 3 servicios y 2 servicios publicados.
- Owner: 3 servicios visibles.
- Anon: 2 servicios publicados visibles.
- Usuario externo: ve solo 2 servicios publicados; no puede ver borradores.
- Smoke test SQL ejecutable: `supabase/tests/catalog_rls_smoke.sql`; ejecutado correctamente con roles `authenticated` y `anon` dentro de una transacción con rollback.
- GitHub Actions run `48942535062`: lint, typecheck y build de producción completados correctamente.
- Vercel deployment del commit `8f8b1a54437ee69b3c62eab349235fe5c5dc1b96`: `READY`.
