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
- Usuario externo: no puede ver borradores.
- GitHub Actions del commit `9fb1f0d70daaf88abadcc842633167fca26e0a73`: lint, typecheck y build de producción completados correctamente.
- Vercel: deployment `READY` para ese commit.
- GitHub Actions run `48942437632`: lint, typecheck y build de producción completados correctamente.
- Vercel deployment del commit `70675fae0d9acbecd8fbc5652a6ea7731b4b357a`: `READY`.
