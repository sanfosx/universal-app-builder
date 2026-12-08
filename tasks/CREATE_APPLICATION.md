# Task: CREATE_APPLICATION

## Objetivo
Crear una aplicación independiente para un negocio concreto utilizando la biblioteca como acelerador.

## Entradas
Usar `templates/PROJECT_DISCOVERY.md` y producir una configuración validada con `schemas/business-requirements.schema.json`.

## Procedimiento
1. Inspeccionar el repositorio destino y confirmar si está vacío o contiene una aplicación existente.
2. Descubrir rubro, actores, procesos, reglas, canales, idioma, moneda y zona horaria.
3. Clasificar requisitos en obligatorios, opcionales y futuros.
4. Seleccionar módulos del catálogo; justificar exclusiones.
5. Diseñar arquitectura, modelo de datos, APIs, permisos, RLS y flujos.
6. Presentar decisiones, supuestos, riesgos y plan por etapas.
7. Implementar la base Next.js + Supabase + Vercel.
8. Implementar portal público, cliente y administración según alcance.
9. Crear migraciones, políticas RLS, seeds y pruebas.
10. Ejecutar lint, typecheck, tests y build disponibles.
11. Documentar variables de entorno, despliegue y operación.

## Criterios de aceptación
- Aplicación independiente y responsive.
- Autenticación y autorización funcionales según roles.
- Datos persistidos en Supabase.
- RLS probado para datos privados.
- Operaciones críticas validadas en servidor.
- Sin secretos en el cliente.
- Pruebas y limitaciones reportadas.
