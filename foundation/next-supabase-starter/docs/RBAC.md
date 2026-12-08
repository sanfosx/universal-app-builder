# RBAC: roles y permisos

## Modelo

Los roles pertenecen a cada membresía de organización:

- `owner`: control total.
- `admin`: control total operativo y configuración de permisos.
- `staff`: permisos explícitos configurables.
- `customer`: permisos explícitos configurables.

Los permisos usan claves estables con formato `recurso.accion`, por ejemplo:

- `orders.read`
- `orders.update`
- `products.read`
- `appointments.create`
- `reports.read`

No se asignan permisos implícitos a `staff` ni `customer`. La ausencia de una asignación significa denegación.

## Migración

Aplicar después de `0001_initial_foundation.sql` y `0002_membership_rls.sql`:

`0003_granular_rbac.sql`

La tabla `organization_role_permissions` está protegida por RLS. Los miembros pueden consultar la matriz de su organización, pero no modificarla directamente. La escritura se realiza mediante la RPC `set_organization_role_permission`, que exige que el usuario actual sea owner o admin.

## Comprobación en SQL

```sql
select public.has_organization_permission(
  '<organization-uuid>',
  'orders.read'
);
```

## Asignar o retirar un permiso

Solo owner/admin puede ejecutar esta operación:

```sql
select public.set_organization_role_permission(
  '<organization-uuid>',
  'staff',
  'orders.read',
  true
);

select public.set_organization_role_permission(
  '<organization-uuid>',
  'staff',
  'orders.read',
  false
);
```

## Uso desde Next.js

Importar `hasOrganizationPermission` o `requireOrganizationPermission` desde `@/lib/auth/permissions`.

- Server Components: comprobar antes de renderizar información protegida.
- Server Actions: comprobar antes de mutar datos.
- Route Handlers: comprobar antes de responder o ejecutar operaciones.
- UI: ocultar acciones no permitidas como mejora de experiencia, nunca como única barrera.

Ejemplo:

```ts
await requireOrganizationPermission(organizationId, "orders.update");
// Ejecutar la operación después de validar el permiso.
```

La función lanza `Error("FORBIDDEN")` si no hay autorización. Los consumidores deben traducir ese caso a una respuesta 403 o una pantalla de acceso denegado.

## Reglas de seguridad

1. No confiar en organizationId, role ni permission enviados por el navegador.
2. Obtener el usuario autenticado desde la sesión Supabase.
3. Comprobar permisos en servidor para cada operación sensible.
4. Mantener RLS en cada tabla de negocio, incluso si existe una guarda en Next.js.
5. No exponer la service role key al navegador.
6. Los roles owner/admin tienen bypass de permisos granulares, pero siguen sujetos al aislamiento por organización.
7. Cada módulo nuevo debe documentar sus claves de permiso y políticas RLS.

## Pendiente de validación

La migración y el helper TypeScript están incorporados como código fuente. Aún deben ejecutarse contra un proyecto Supabase de prueba y cubrirse con pruebas de integración para owner, admin, staff, customer, usuario no miembro y organización ajena.
