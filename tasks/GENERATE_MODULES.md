# Task: GENERATE_MODULES

## Objetivo
Traducir la selección declarativa de módulos de un negocio en código real, aislado por dominio y validado.

## Entradas
- Configuración validada en `src/config/business.ts`.
- Catálogo tipado en `src/lib/config/module-registry.ts`.
- Contrato funcional de cada módulo en `templates/MODULE_SPECIFICATION.md`.
- Requerimientos y criterios de aceptación aprobados.

## Procedimiento
1. Leer la configuración y obtener la lista de módulos habilitados.
2. Validar que cada módulo exista en el registro y que sus dependencias estén seleccionadas.
3. Separar módulos disponibles de los que solo están en catálogo.
4. Para cada módulo seleccionado y aún no implementado, completar su especificación funcional antes de escribir código.
5. Definir entidades propias del dominio, relaciones, estados, invariantes y reglas de transición.
6. Diseñar migraciones SQL, índices, restricciones, grants y políticas RLS.
7. Definir permisos granulares por recurso y acción, alineados con los actores del negocio.
8. Implementar repositorios, servicios, validaciones Zod, Route Handlers o Server Actions y manejo de errores.
9. Implementar vistas públicas, portal del cliente y panel administrativo según la audiencia del módulo.
10. Registrar eventos de dominio e integraciones solo cuando formen parte del alcance.
11. Crear pruebas unitarias, integración, autorización, RLS, concurrencia y E2E según criticidad.
12. Integrar navegación y accesos solo para módulos implementados y habilitados.
13. Actualizar el registro del módulo a `available` únicamente cuando todos los criterios de aceptación estén cubiertos.
14. Ejecutar lint, typecheck, tests y build; documentar resultados.

## Estructura sugerida por módulo
```text
src/
  modules/<module>/
    components/
    schemas/
    services/
    repositories/
    types/
    permissions.ts
    index.ts
supabase/migrations/
  <timestamp>_<module>.sql
```

No crear archivos vacíos ni carpetas decorativas. Adaptar la estructura al tamaño del módulo.

## Reglas obligatorias
- No crear una tabla universal para entidades de diferentes dominios.
- No duplicar autenticación, clientes, permisos o utilidades ya existentes.
- No habilitar en producción módulos que solo tengan UI o solo backend.
- No confiar en la navegación para autorizar operaciones.
- No omitir RLS, validación de servidor ni pruebas de aislamiento.
- No modificar datos ni migraciones aplicadas de forma destructiva sin aprobación.
- No declarar disponible un módulo si faltan migraciones, autorización, pruebas o persistencia real.

## Criterios de aceptación
- Dependencias satisfechas.
- Modelo de datos normalizado y específico del dominio.
- Operaciones protegidas en servidor y RLS.
- Interfaces acordes a cada actor.
- Estados, errores y validaciones cubiertos.
- Pruebas ejecutadas y resultados informados.
- Documentación y catálogo actualizados.
