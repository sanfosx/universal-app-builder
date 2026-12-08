# Estado de la foundation técnica

## Entregado en 0.1.0

Ubicación: `foundation/next-supabase-starter/`

- Starter Next.js 16 App Router + React + TypeScript.
- Tailwind CSS 4 y configuración ESLint flat.
- Clientes Supabase browser y server con `@supabase/ssr`.
- Proxy de Next.js 16 para refresco de sesión con `auth.getClaims()`.
- Registro e inicio de sesión por email/contraseña.
- Dashboard privado con verificación de claims en servidor.
- Endpoint de salud `GET /api/health`.
- Migraciones iniciales para perfiles, organizaciones y membresías.
- RLS para aislamiento de organizaciones y RPC transaccional para crear organización/owner.
- Helper SECURITY DEFINER limitado al usuario autenticado para evitar recursión de RLS y consultas de membresías de terceros.
- RBAC granular por organización: owner/admin, staff/customer y permisos explícitos por recurso/acción.
- RPC segura para asignar o retirar permisos, con autorización owner/admin y comportamiento fail-closed.
- Helper TypeScript para comprobar permisos desde el servidor.

## Configuración local

1. Copiar `.env.example` a `.env.local`.
2. Configurar URL y publishable key del proyecto Supabase de la aplicación.
3. Aplicar, en orden, las migraciones de `supabase/migrations/`.
4. Ejecutar `npm install`.
5. Ejecutar `npm run dev`.

## Verificación pendiente

El repositorio contiene el código y las migraciones. Se agregó un workflow de GitHub Actions para ejecutar instalación, lint, typecheck y build ante cambios en la foundation. La ejecución de ese workflow y la aplicación de migraciones en un proyecto Supabase real todavía deben confirmarse. Tampoco se ejecutaron pruebas E2E ni pruebas de integración de RLS/RBAC. No considerar la foundation lista para producción hasta completar esas verificaciones.

## Próximas tareas

1. Ejecutar instalación, typecheck, lint y build en un entorno Node compatible.
2. Agregar pruebas unitarias e integración para auth, RLS y RPC de organizaciones.
3. Añadir recuperación de contraseña, callback de confirmación y gestión de sesiones.
4. Validar RBAC con pruebas de integración en Supabase: owner, admin, staff, customer, no miembro y organización ajena.
5. Crear shell administrativo reutilizable y portal de cliente.
6. Añadir módulos de clientes, productos, servicios, pedidos, ventas y reservas como paquetes opcionales.
