# Módulo Clientes

## Funcionalidades disponibles
- Alta y edición de personas y empresas.
- Email, teléfono, identificación fiscal, dirección y notas internas.
- Estados activo, inactivo y prospecto.
- Archivado lógico.
- Búsqueda por nombre, empresa, email y teléfono.
- Filtro por estado, paginación, selector de organización y exportación CSV protegida contra fórmulas maliciosas.
- Portal de cliente en `/portal/profile` para consultar y modificar sus datos de contacto.
- Vinculación automática por email con cuentas Supabase Auth verificadas.

## Seguridad
- RLS por organización y usuario vinculado.
- Permisos `customers.read/create/update/delete`.
- La tabla global `platform_admins` no tiene acceso directo desde la API de cliente.
- `is_platform_admin()` solo devuelve un booleano para la sesión autenticada.
- El superadmin global puede consultar todas las organizaciones y sus clientes.
- El portal propio solo puede modificar email, teléfono y dirección. El trigger bloquea cambios de organización, creador y campos internos.
- La vinculación automática requiere coincidencia con una cuenta Auth cuyo email esté verificado.
- No se expone la clave `service_role` al cliente.

## Superadministrador
El usuario existente `sanfosx@gmail.com` fue asignado a `public.platform_admins` y como `owner` de la organización de demostración. El acceso global se valida en servidor y base de datos.

Ruta: `/superadmin`.

## Datos de demostración en Universal App Builder
Organización: `universal-app-builder-demo`.
Registros: 9 clientes ficticios/de demostración. Los emails con dominio `.example.test` son direcciones reservadas para pruebas.
También existe una ficha de prueba vinculada al email de la cuenta administradora.

## Pruebas de seguridad ejecutadas
- El usuario superadmin autenticado ve los 9 registros de demostración.
- Un UUID autenticado no relacionado obtiene 0 registros de esa organización.
- RLS está activo y las cuatro políticas de clientes están presentes.

El script reproducible está en `supabase/tests/customers_rls.sql`.

## Migraciones
- `0005_customers_module.sql`
- `0006_harden_customers_updates.sql`
- `0007_customers_creator_index.sql`
- `0008_platform_superadmin.sql`
- `0009_fix_customer_portal_access.sql`
- `0010_platform_admin_organization_visibility.sql`
- `0011_fix_customer_email_constraint.sql`
- `0012_auto_link_verified_customer_accounts.sql`
- `0013_platform_admin_global_customer_read.sql`
- `0014_preserve_customer_self_link_on_email_change.sql`

Las migraciones se aplicaron al proyecto Supabase `universal-app-builder` en `sa-east-1`. Cada aplicación generada debe ejecutar sus propias migraciones en su propio proyecto Supabase.

## Mejoras futuras
- Exportación XLSX con formatos y filtros guardados.
- Vinculación manual de cuentas cliente existentes desde una pantalla administrativa.
- Pruebas E2E con dos cuentas Auth reales independientes; actualmente se ejecutaron pruebas SQL de aislamiento con una sesión superadmin y una identidad no relacionada.
