# Módulo Servicios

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

- `supabase/migrations/0018_services_module.sql`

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
- La validación de CI y el despliegue de la interfaz administrativa y catálogo público siguen pendientes antes de marcar el módulo como disponible.
