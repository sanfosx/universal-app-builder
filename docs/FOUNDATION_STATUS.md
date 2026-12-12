# Estado de la foundation técnica

## Entregado

Ubicación: `foundation/next-supabase-starter/`

- Next.js App Router + React + TypeScript + Tailwind CSS.
- Clientes Supabase browser/server con `@supabase/ssr`.
- Proxy de Next.js para refresco de sesión con `auth.getClaims()`.
- Registro e inicio de sesión por email/contraseña.
- Dashboard privado con accesos rápidos dinámicos según los módulos habilitados.
- Organizaciones, membresías y RBAC granular por organización.
- Clientes: directorio, portal, búsqueda, filtros y archivado.
- Productos: catálogo, categorías, variantes, Storage, administración y catálogo público.
- Servicios: categorías, tarifas, duración, capacidad, buffers, Storage y catálogo público.
- Reservas: recursos, agenda semanal, excepciones, slots públicos, reservas, estados, reprogramación, cancelación y enlaces seguros sin contraseña.
- Pedidos: cabecera, líneas con snapshots de catálogo, estados operativos, estado de pago informativo, portal de cliente y movimientos de stock transaccionales. Migración aplicada; cuatro tablas con RLS y políticas; smoke test SQL con rollback correcto; prueba RLS con identidad no miembro devuelve cero pedidos; RPC disponibles para `authenticated` y revocadas a `anon`; GitHub Actions (lint, typecheck y build) correcto; preview de Vercel `READY`. La prueba de navegador autenticada queda pendiente porque Vercel Deployment Protection devuelve 403 a clientes sin sesión Vercel; no se desactivó la protección. PR #1 fusionado en `main` (commit `31d4c989`); producción todavía apunta a `c521f1d` porque la cuota diaria de deployments Vercel bloqueó la publicación del merge. El preview validado es un deployment anterior al merge, con código equivalente; no se promovió directamente porque Vercel reconstruye previews al promoverlos.
- Ventas y Pagos (rama `feature/sales-payments`): ventas emitidas desde pedidos, snapshots comerciales, libro de cobros/reembolsos, pagos parciales, estados pendientes, idempotencia y auditoría. Migración aplicada; cuatro tablas con RLS y políticas; smoke test SQL transaccional y prueba RLS de identidad no miembro correctos; GitHub Actions run `48961466605` aprobó lint, typecheck y build. Preview bloqueado por cuota diaria de Vercel (HTTP 402); prueba autenticada de navegador pendiente. Mantener en catálogo hasta completar preview y E2E.
- Auditoría de reservas y rate limit básico por correo/organización.
- RLS en tablas de los módulos entregados y políticas de Storage.
- Migraciones versionadas y pruebas SQL transaccionales.

## Infraestructura validada

- Supabase dedicado: proyecto `osupgswxdsskeqgdvbjp`.
- Vercel: proyecto `universal-app-builder`.
- GitHub Actions run `48946445261`: lint, typecheck y build de producción correctos.
- Vercel deployment para commit `2077bccd6be6484a3a2232b89ea9036270fe890e`: READY.
- Smoke tests SQL ejecutados en Supabase para RLS, catálogo, disponibilidad, capacidad, reprogramación, cancelación y tokens. Las pruebas con datos temporales se ejecutaron con rollback.

## Rutas disponibles

- `/dashboard`
- `/dashboard/customers`
- `/dashboard/products`
- `/dashboard/services`
- `/dashboard/reservations`
- `/dashboard/orders`
- `/portal/orders`
- `/dashboard/sales` (rama de trabajo)
- `/dashboard/payments` (rama de trabajo)
- `/portal/sales` (rama de trabajo)
- `/portal/sales` (rama de trabajo)
- `/book/{organizationSlug}`
- `/booking/manage?token={token}`
- `/catalog/{organizationSlug}`
- `/services/{organizationSlug}`

## Pendientes antes de producción comercial

1. Ejecutar pruebas E2E reales en navegador con cuentas de dos organizaciones.
2. Integrar email/WhatsApp para enviar automáticamente enlaces de reserva.
3. Añadir rate limit por IP y CAPTCHA al formulario público.
4. Integrar Google Calendar u otros calendarios si el negocio lo requiere.
5. Completar edición/desactivación de recursos y administración avanzada de reglas.
6. Incorporar pruebas unitarias e integración automatizadas en Vitest/Playwright.
7. Revisar y resolver las advertencias existentes de Supabase Auth/RBAC sobre funciones SECURITY DEFINER y protección de contraseñas filtradas.

No considerar validadas las funciones que figuren en catálogo. La foundation solo debe ofrecer como disponibles los módulos que tengan código, migraciones, RLS y pruebas documentadas.
