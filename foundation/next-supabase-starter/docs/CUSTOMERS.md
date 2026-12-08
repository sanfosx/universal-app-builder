# Módulo Clientes

## Alcance implementado
- Directorio por organización, con personas y empresas.
- Datos de contacto, identificación fiscal, dirección y notas internas.
- Estados activo, inactivo y prospecto.
- Edición y archivado lógico.
- Vinculación opcional a una identidad de Supabase Auth.
- Interfaz administrativa en `/dashboard/customers`.

## Seguridad
- RLS habilitado; no se concede acceso a `anon`.
- Lectura limitada a miembros autorizados con `customers.read`, o al usuario vinculado a su propia ficha.
- Altas, cambios y borrado físico requieren permisos explícitos.
- Owner/admin heredan permisos mediante `has_organization_permission`; staff/customer requieren permisos asignados en RBAC.
- `organization_id` y `created_by` son inmutables mediante trigger.
- Las acciones del servidor validan con Zod y verifican permisos; RLS sigue siendo la última barrera.

## Permisos
- `customers.read`
- `customers.create`
- `customers.update`
- `customers.delete`

## Migraciones
- `0005_customers_module.sql`
- `0006_harden_customers_updates.sql`
- `0007_customers_creator_index.sql`

Las migraciones se aplicaron al proyecto Supabase `universal-app-builder` (región `sa-east-1`). Las nuevas aplicaciones generadas deben ejecutar estas migraciones en su propio proyecto Supabase.

## Limitaciones pendientes
- Búsqueda avanzada, filtros, paginación y exportación.
- Selector de organización cuando el usuario pertenece a varias.
- Vista de portal cliente con ficha propia editable.
- Pruebas automatizadas de aislamiento RLS con usuarios de dos organizaciones.
