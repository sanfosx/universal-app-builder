# Universal App Foundation — Next.js + Supabase

Starter técnico para generar aplicaciones independientes. Basado en Next.js 16 App Router, React, TypeScript, Tailwind CSS 4 y Supabase.

## Incluye
- App Router con páginas públicas y privadas.
- Supabase SSR: cliente browser, server y Proxy de refresco de sesión.
- Registro e inicio de sesión por email/contraseña.
- Ruta privada de dashboard que verifica claims en servidor.
- Endpoint `GET /api/health`.
- Migración inicial con perfiles, organizaciones, membresías y RLS.
- RPC transaccional para crear una organización y su owner.

## Requisitos
- Node.js 20.9 o superior.
- Proyecto Supabase independiente para esta aplicación.
- npm, pnpm, yarn o bun.

## Configuración
1. Copiar `.env.example` a `.env.local`.
2. Completar `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. Ejecutar la migración `supabase/migrations/0001_initial_foundation.sql` en el proyecto Supabase.
4. Instalar dependencias y ejecutar `npm run dev`.

## Scripts
- `npm run dev`
- `npm run lint`
- `npm run typecheck`
- `npm run build`

## Seguridad
- La publishable key puede estar en el navegador; nunca agregar `service_role` a variables `NEXT_PUBLIC_*`.
- La autorización real depende de RLS y validaciones de servidor, no de ocultar enlaces en la UI.
- La RPC de creación de organización exige una sesión autenticada y crea la membresía owner en la misma transacción.
- Las políticas de negocio y los permisos adicionales deben agregarse por dominio y probarse antes de producción.

## Personalización
Añadir módulos específicos del rubro en capas: esquema/migración + RLS + validación + servicio/API + UI + pruebas. No incorporar todas las entidades de todos los rubros en un esquema universal.
