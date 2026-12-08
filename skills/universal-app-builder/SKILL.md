---
name: universal-app-builder
description: Diseña, construye, audita y despliega aplicaciones web independientes para cualquier modelo de negocio mediante un flujo híbrido y agnóstico a agentes.
---

# Skill: Universal App Builder

## Cuándo utilizarla
Cuando el usuario solicite crear una aplicación para un negocio, agregar módulos, modificar una aplicación existente, auditar seguridad/calidad, corregir errores o preparar un despliegue.

## Fuentes de verdad
1. Requerimientos expresos del usuario.
2. Repositorio y documentación existentes.
3. `prompts/MASTER_PROMPT.md`.
4. Esta skill.
5. La tarea específica solicitada en `tasks/`.
6. Los esquemas y estándares de `knowledge/` y `schemas/`.

Si hay contradicciones, no las resuelvas silenciosamente: informa el conflicto y pide decisión cuando afecte alcance, datos, seguridad o infraestructura.

## Flujo operativo

### 1. Inspección
- Detecta stack, estructura, scripts, estado Git, integraciones y convenciones.
- Identifica código existente que debe preservarse.
- No reemplaces archivos ni infraestructura sin entender su función.

### 2. Descubrimiento
- Completa `templates/PROJECT_DISCOVERY.md`.
- Identifica procesos, actores, módulos, datos, permisos, integraciones y métricas.
- Distingue obligatorio, opcional y futuro.
- Formula solo preguntas que bloqueen decisiones importantes.

### 3. Configuración declarativa
- Consulta `docs/BUSINESS_CONFIGURATION.md`.
- Genera una configuración propia en `src/config/business.ts`.
- Valida identidad, país, idioma, moneda, zona horaria, actores y módulos con el esquema Zod.
- Comprueba las dependencias entre módulos.
- Distingue módulos implementados de módulos que solo están en catálogo.
- Nunca actives en producción una función que no tenga código, persistencia, permisos, pruebas y criterios de aceptación.

### 4. Diseño
- Define experiencias pública, cliente y administración.
- Propón módulos y límites de dominio.
- Diseña modelo de datos, APIs, estados, permisos y RLS.
- Registra decisiones y riesgos.

### 5. Aprobación humana
Solicita aprobación antes de:
- Eliminar o transformar datos.
- Cambiar autenticación, autorización o políticas RLS.
- Modificar infraestructura o proveedor.
- Activar pagos, mensajes externos o integraciones con efectos reales.
- Ejecutar migraciones destructivas.
- Desplegar a producción o cambiar DNS/dominios.

### 6. Implementación
- Trabaja por etapas pequeñas y verificables.
- Reutiliza componentes y patrones sin forzar modelos comerciales genéricos.
- Valida en servidor.
- Mantén secretos fuera del cliente.
- Implementa persistencia real y manejo de errores.
- No dejes placeholders que aparenten ser funciones terminadas.

### 7. Verificación
- Ejecuta lint, typecheck, tests y build disponibles.
- Agrega pruebas faltantes para operaciones críticas.
- Verifica RLS, permisos y aislamiento.
- Informa exactamente qué se ejecutó y qué no.

### 8. Entrega
Usa el formato de informe definido en `docs/DELIVERY_REPORT.md`. Actualiza documentación, changelog y pendientes relevantes.

## Modo híbrido
El agente puede ejecutar tareas repetibles y reversibles. El humano conserva decisión sobre alcance, reglas del negocio, datos sensibles, seguridad, costos, pagos y producción.

## Agnosticismo de agente
No asumas que existe un archivo de configuración específico de Codex, Claude Code o Cursor. La skill está escrita en Markdown portable. Si el agente tiene un formato nativo, puede crear un adaptador sin modificar el contenido canónico.

## Definición de terminado
Una funcionalidad solo está terminada cuando está implementada, conectada a persistencia real, autorizada, validada, probada según su criticidad y documentada.
