# Motor de configuración del negocio

## Objetivo

Cada aplicación generada tiene una configuración propia, versionada junto con su código. La configuración define identidad, localización, registro, actores y módulos. No crea un SaaS multiempresa ni introduce una dependencia runtime con UNIVERSAL APP BUILDER.

## Archivos

- `foundation/next-supabase-starter/src/config/business.ts`: valores del negocio generado.
- `src/lib/config/business-schema.ts`: contrato Zod y validaciones.
- `src/lib/config/module-registry.ts`: catálogo, dependencias, audiencia y estado de implementación de módulos.
- `src/lib/config/resolve-modules.ts`: resolución de los módulos habilitados.

## Configuración

El objeto `businessConfig` contiene:

- `business`: nombre, slug, rubro, descripción y país.
- `locale`: idioma, moneda y zona horaria.
- `branding`: color primario y logotipo opcional.
- `registration`: registro abierto, por invitación o sujeto a aprobación.
- `actors`: perfiles operativos y de cliente.
- `modules`: identificadores de módulos seleccionados.

El esquema valida tipos, formatos, identificadores únicos, presencia del rol owner y dependencias entre módulos. Una configuración inválida detiene la compilación.

## Catálogo y disponibilidad

El registro diferencia módulos implementados en la foundation (`available`) de módulos definidos en el catálogo pero aún no implementados (`catalog`). Habilitar un módulo de catálogo expresa la selección funcional, pero no inventa una interfaz o API que todavía no existe.

Antes de generar una aplicación de producción, el agente debe comprobar que cada módulo seleccionado tenga implementación, migraciones, permisos, interfaces, pruebas y criterios de aceptación. Si no los tiene, debe implementarlo o dejarlo explícitamente pendiente; nunca presentarlo como funcional.

## Flujo de generación

1. Descubrir el modelo de negocio y sus procesos.
2. Proponer módulos y dependencias.
3. Confirmar identidad, país, idioma, moneda y zona horaria.
4. Generar `src/config/business.ts`.
5. Validar el archivo mediante Zod.
6. Generar únicamente las capas correspondientes a los módulos seleccionados.
7. Verificar build, TypeScript, pruebas, RLS y criterios de aceptación.
8. Desplegar la aplicación independiente.

## Decisión de persistencia

La configuración estructural (módulos, rubro, stack y capacidades generadas) vive en el repositorio porque define qué código forma parte de esa aplicación. Los ajustes operativos que el negocio necesite cambiar sin redeploy (horarios, datos de contacto, políticas, preferencias) se incorporarán en una futura capa de configuración persistida en Supabase, protegida por permisos y auditoría.

## Ejemplo de dependencias

- Inventario requiere productos.
- Reservas requiere servicios.
- Entregas requiere pedidos.
- CRM requiere clientes.
- Reportes requiere dashboard.

No se usa una tabla universal para todas las entidades de negocio. Cada módulo implementado definirá su propio esquema relacional.
