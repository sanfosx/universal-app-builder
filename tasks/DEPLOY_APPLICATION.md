# Task: DEPLOY_APPLICATION

## Objetivo
Preparar y ejecutar un despliegue seguro en Vercel.

## Precondiciones
- Repositorio y rama confirmados.
- Proyecto Vercel identificado.
- Proyecto Supabase identificado.
- Variables requeridas documentadas.
- Migraciones revisadas.
- Build y pruebas satisfactorios o excepciones aprobadas.

## Procedimiento
1. Verificar estado Git y rama destino.
2. Verificar configuración de build y runtime.
3. Comprobar variables requeridas sin imprimir secretos.
4. Revisar migraciones y RLS.
5. Distinguir preview y production.
6. Presentar riesgos y solicitar autorización para producción.
7. Desplegar solo con acceso y autorización.
8. Verificar URL, logs, autenticación, rutas críticas y persistencia.
9. Registrar commit, entorno, resultado y rollback.

Nunca afirmar que se desplegó si solo se preparó la configuración.
