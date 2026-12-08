# Task: CREATE_APPLICATION

## Objetivo
Crear una aplicación independiente para un negocio concreto utilizando la biblioteca como acelerador.

## Entradas
Usar `templates/PROJECT_DISCOVERY.md` y producir una configuración validada. Consultar `docs/BUSINESS_CONFIGURATION.md` y el esquema de requerimientos.

## Procedimiento
1. Inspeccionar el repositorio destino y confirmar si está vacío o contiene una aplicación existente.
2. Descubrir rubro, actores, procesos, reglas, canales, idioma, moneda, país y zona horaria.
3. Clasificar requisitos en obligatorios, opcionales y futuros.
4. Seleccionar módulos del catálogo; justificar exclusiones y validar dependencias.
5. Generar la configuración propia en `src/config/business.ts` a partir del contrato Zod de la foundation.
6. Confirmar que cada módulo seleccionado esté implementado. Un módulo de catálogo no se puede presentar como funcional.
7. Diseñar arquitectura, modelo de datos, APIs, permisos, RLS y flujos específicos del negocio.
8. Presentar decisiones, supuestos, riesgos y plan por etapas.
9. Implementar la base Next.js + Supabase + Vercel.
10. Implementar portal público, cliente y administración según alcance.
11. Crear migraciones, políticas RLS, seeds y pruebas.
12. Ejecutar lint, typecheck, tests y build disponibles.
13. Documentar variables de entorno, despliegue y operación.

## Criterios de aceptación
- Aplicación independiente y responsive.
- Configuración de negocio válida y versionada.
- Solo módulos requeridos, con dependencias satisfechas.
- Ningún módulo marcado como disponible sin implementación real.
- Autenticación y autorización funcionales según roles.
- Datos persistidos en Supabase.
- RLS probado para datos privados.
- Operaciones críticas validadas en servidor.
- Sin secretos en el cliente.
- Pruebas y limitaciones reportadas.
