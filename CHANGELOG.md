# Changelog

## Unreleased
- Added Sales and Payments modules: order-to-sale snapshots, partial/manual payments, pending transaction confirmation, refunds, idempotency, customer purchase history and audit trail. The payment ledger synchronizes the legacy order payment status and blocks conflicting manual edits. Online gateway adapters and fiscal invoicing remain out of scope.

## Unreleased
- Added initial Orders module implementation on `feature/orders-module`: order header/items, status history, stock movements, secure database RPCs, admin management and authenticated customer portal.

## 0.2.0
- Motor declarativo de configuración de negocio validado con Zod.
- Registro tipado de módulos con dependencias y estado de implementación.
- Resolución de módulos habilitados y dashboard basado en configuración.
- Documentación del contrato de configuración y flujo de generación modular.
- Actualización del prompt maestro, skill y tareas de creación de aplicaciones.

## 0.1.0
- Estructura inicial de biblioteca universal.
- Prompt maestro y skill portable.
- Tareas para crear, ampliar, modificar, auditar, corregir y desplegar aplicaciones.
- Principios, arquitectura, workflow y roadmap.
- Esquemas JSON, plantillas y ejemplos de gastronomía, barbería y servicios técnicos.
- Validación automática de archivos JSON en GitHub Actions.
