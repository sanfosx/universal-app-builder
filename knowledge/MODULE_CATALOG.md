# Catálogo inicial de módulos

Los módulos son capacidades seleccionables, no funcionalidades obligatorias para todos los negocios.

| Dominio | Módulos posibles |
|---|---|
| Identidad | Autenticación, usuarios, roles, permisos, perfiles |
| Comercial | Clientes, CRM, prospectos, productos, servicios, categorías |
| Ventas | Carrito, pedidos, ventas, presupuestos, cotizaciones, pagos |
| Operaciones | Reservas, agenda, órdenes de trabajo, entregas, envíos |

## Pedidos (implementación en validación)

Pedidos por organización, con cliente, líneas de productos y variantes, snapshot de precios/impuestos/descuentos, estados operativos, consulta del cliente autenticado, auditoría de estados y control de stock al confirmar/cancelar. La primera versión no procesa pagos ni checkout público. Ver `foundation/next-supabase-starter/docs/ORDERS.md`.

## Reservas y turnos (foundation disponible)

Agenda semanal por organización y recurso, profesionales/salas/equipos, capacidad, buffers, excepciones, slots públicos, reservas pendientes/confirmadas, reprogramación y cancelación por enlace seguro sin contraseña, auditoría y protección básica contra abuso. Ver `docs/RESERVATIONS.md`.
| Recursos | Inventario, proveedores, empleados, profesionales, sucursales |
| Comunicación | Email, notificaciones, WhatsApp, historial |
| Gestión | Dashboard, reportes, auditoría, configuración |
| Automatización | Webhooks, workflows, tareas programadas, n8n/Make |
| IA | Asistentes, clasificación, búsqueda autorizada, generación y resúmenes |

Cada módulo debe definir alcance, entidades, APIs, permisos, eventos, estados, UI, pruebas, dependencias y criterios de aceptación.
