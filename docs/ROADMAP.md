# Roadmap

## Fase 1 — Fundación
- [x] Estructura de repositorio.
- [x] Prompt maestro y skill portable.
- [x] Tareas iniciales, principios y arquitectura.
- [x] Esquemas JSON y ejemplos de rubros.

## Fase 2 — Foundation técnica
- [x] Starter Next.js + Supabase.
- [x] Configuración de entornos y clientes Supabase server/browser.
- [x] Autenticación, organizaciones, perfiles, roles y permisos.
- [x] Pipeline CI con lint, typecheck y build.
- [ ] Sistema general de errores, logging y observabilidad ampliada.

## Fase 3 — Componentes y módulos
- [x] Dashboard y accesos rápidos dinámicos.
- [x] Clientes.
- [x] Productos, categorías, variantes e imágenes.
- [x] Servicios y catálogo público.
- [x] Reservas, agenda, disponibilidad y enlaces seguros.
- [x] Pedidos: cabecera, artículos, estados, portal cliente y movimientos de stock vinculados a confirmación/cancelación.
- [ ] Ventas, pagos integrados e inventario avanzado.
- [ ] Notificaciones e integraciones externas.

## Fase 4 — Calidad y seguridad
- [x] Migraciones y políticas RLS de los módulos disponibles.
- [x] Smoke tests SQL para aislamiento y operaciones críticas.
- [x] Validación de lint, TypeScript y build en CI.
- [ ] Suite Vitest completa.
- [ ] Suite Playwright E2E.
- [ ] Pruebas de navegador con usuarios reales de dos organizaciones.
- [ ] Resolver advertencias existentes de Supabase Auth/RBAC.

## Fase 5 — Dashboard de biblioteca
- [ ] Explorador de prompts, skills, tareas y módulos.
- [ ] Constructor de configuración del negocio.
- [ ] Generador de especificaciones.
- [ ] Versionado y comparación de recursos.
- [ ] Exportación de paquetes para agentes.

## Fase 6 — Generador y ejemplos
- [ ] Generador de estructura de proyectos.
- [ ] Ejemplo completo de gastronomía.
- [ ] Ejemplo completo de barbería.
- [ ] Ejemplo de servicios técnicos.
- [ ] Ejemplo de comercio/e-commerce.

## Fase 7 — Release
- [ ] Documentación de contribución.
- [ ] Versionado semántico y changelog automatizado.
- [ ] Publicación estable 1.0.

## Siguiente prioridad
Módulo Pedidos integrado tras migración, smoke test SQL, RLS, CI y preview READY. La prueba autenticada de navegador queda como verificación manual pendiente por Deployment Protection. Próxima etapa: Ventas y Pagos con libro de transacciones, conciliación y adaptadores de proveedores; no procesar cobros reales hasta configurar credenciales y webhooks.
