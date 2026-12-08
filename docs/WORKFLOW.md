# Flujo de trabajo híbrido

## Ciclo
Descubrir → diseñar → aprobar → implementar → probar → documentar → desplegar.

## Autonomía del agente
Puede inspeccionar, analizar, proponer, escribir documentación, implementar cambios acotados y ejecutar pruebas no destructivas.

## Aprobación humana obligatoria
- Cambios destructivos de datos.
- Cambios en auth, roles, permisos o RLS.
- Pagos, mensajería y otras acciones externas con efectos reales.
- Cambios de infraestructura, costos o proveedor.
- Despliegues a producción, DNS y dominios.
- Decisiones de negocio no especificadas.

## Reglas
- No ocultar supuestos.
- No imprimir secretos.
- No ejecutar migraciones destructivas por defecto.
- No declarar pruebas o despliegues no ejecutados.
- Mantener commits pequeños y documentación actualizada.
