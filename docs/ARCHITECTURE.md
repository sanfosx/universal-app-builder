# Arquitectura de UNIVERSAL APP BUILDER

## Propósito
Mantener una biblioteca portable que guíe la creación de aplicaciones independientes para múltiples rubros.

## Componentes
1. **Universal App Foundation:** estándares, patrones y arquitectura base.
2. **Portal del cliente:** experiencia privada para consultar y operar.
3. **Panel administrativo:** gestión, configuración, usuarios y reportes.
4. **Módulos reutilizables:** capacidades seleccionables por proyecto.
5. **Infraestructura:** GitHub, Vercel y Supabase como stack predeterminado.
6. **Agentes:** cualquier agente capaz de leer y modificar archivos del repositorio.

## Separación de responsabilidades
- Biblioteca: instrucciones, esquemas, plantillas, ejemplos y estándares.
- Aplicación generada: código, datos, identidad, reglas y despliegue propios.
- Dashboard de biblioteca: futura interfaz para explorar, configurar y versionar recursos. No es dependencia runtime de las apps generadas.

## Stack de referencia
Next.js App Router + React + TypeScript + Tailwind + shadcn/ui + Zod + React Hook Form + Supabase + Vercel + Vitest + Playwright.

## Datos
Cada proyecto diseña su propio esquema PostgreSQL. Separar entidades maestras, transaccionales y de configuración cuando sea útil; evitar una tabla universal que mezcle dominios.

## Backend
Route Handlers como Vercel Functions. Separar handlers, servicios, repositorios, schemas y tipos. Usar transacciones para consistencia multi-entidad e idempotencia para reintentos/webhooks.

## Seguridad
RLS en datos privados, validación en servidor, secretos solo en entorno seguro, autorización por propiedad/membresía/rol/permiso y pruebas de aislamiento.

## Infraestructura independiente
No compartir por defecto base de datos, credenciales, proyecto Vercel ni secretos entre aplicaciones generadas.
