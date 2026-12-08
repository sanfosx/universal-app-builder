# UNIVERSAL APP BUILDER

Biblioteca agnóstica de agentes para diseñar, construir, validar y desplegar aplicaciones independientes para distintos modelos de negocio.

## Stack objetivo
- Next.js App Router, React y TypeScript
- Tailwind CSS y shadcn/ui
- Supabase: PostgreSQL, Auth, Storage y Row Level Security
- Vercel: hosting y funciones backend
- Zod, React Hook Form, Vitest y Playwright

## Principios
- Cada negocio genera una aplicación independiente.
- Reutilizar módulos, contratos y patrones sin mezclar datos ni reglas entre clientes.
- Mantener al agente intercambiable y el flujo híbrido con supervisión humana.
- No publicar secretos; configurar variables de entorno por proyecto.
- Configurar el negocio declarativamente y validar módulos y dependencias antes de generar código.
- No declarar disponible un módulo que todavía no tenga implementación, persistencia, autorización y pruebas.

## Motor de configuración
La foundation incluye un contrato Zod, un registro tipado de módulos y validación de dependencias. La configuración propia de cada aplicación vive en `foundation/next-supabase-starter/src/config/business.ts`.

Consultar [documentación del motor de configuración](docs/BUSINESS_CONFIGURATION.md) y [tarea de generación modular](tasks/GENERATE_MODULES.md).

## Estructura
Consultar `prompts/`, `skills/`, `tasks/`, `knowledge/`, `schemas/`, `templates/`, `examples/` y `docs/`.
