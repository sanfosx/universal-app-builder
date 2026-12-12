# Módulo Reservas y Turnos

## Estado
Disponible en la foundation. La interfaz administrativa y el flujo público están implementados; la disponibilidad se valida en PostgreSQL al consultar y al confirmar.

## Capacidades
- Agenda semanal por organización o recurso.
- Recursos reservables: profesionales, salas, equipos u otros.
- Capacidad por servicio y por recurso.
- Duración y márgenes previos/posteriores del servicio.
- Intervalos de inicio configurables por regla.
- Excepciones de agenda: bloqueos y aperturas especiales.
- Consulta pública de horarios disponibles.
- Solicitud pública de reserva con estado inicial `pending` y retención temporal de 20 minutos.
- Confirmación, cancelación, finalización y ausencia desde administración.
- Reprogramación y cancelación por enlace seguro sin contraseña.
- Token aleatorio de 256 bits; solo se persiste SHA-256, con vencimiento a 30 días y revocación al cancelar.
- Auditoría de creación, reprogramación, cancelación y cambios de estado administrativos.
- Límite de 5 solicitudes por correo y organización en una ventana móvil de una hora.
- Bloqueo transaccional y comprobación de capacidad para evitar reservas solapadas, incluso cuando un recurso se comparte entre servicios.

## Rutas
- Administración: `/dashboard/reservations`
- Solicitud pública: `/book/{organizationSlug}`
- Gestión privada por enlace: `/booking/manage?token={token}`

## Migraciones
- `0023_reservations_module.sql`: recursos, reglas, excepciones, reservas, tokens, auditoría, RLS y RPC de creación/gestión.
- `0024_reservation_public_lookup_and_audit.sql`: consulta de reserva por token y auditoría de cambios administrativos.
- `0025_public_slots_and_abuse_protection.sql`: consulta de horarios y limitación por correo.
- `0026_fix_public_slot_timezone_math.sql`: corrección de cálculos de fecha/hora local.
- `0027_reservation_state_machine.sql`: transiciones válidas y prevención de auditoría duplicada.
- `0028_enforce_shared_resource_capacity.sql`: control atómico de capacidad del recurso.
- `0029_reservation_token_and_capacity_fixes.sql`: preservación de estado confirmado al reprogramar, lectura posterior a revocación y capacidad compartida entre servicios.
- `0030_reservation_audit_read_policy.sql`: lectura del historial de auditoría para personal autorizado.
- `0031_revoke_anonymous_reservation_table_access.sql`: revoca el acceso directo de anon a filas de reservas; las operaciones públicas permanecen limitadas a RPC.

## Permisos
- `reservations.read`
- `reservations.create`
- `reservations.update`
- `availability.read`
- `availability.manage`

Owner/admin heredan todos los permisos de la organización. El rol staff recibe lectura, creación y actualización de reservas, además de lectura de disponibilidad. La gestión de recursos y horarios queda reservada a owner/admin salvo asignación explícita.

## Seguridad y consistencia
- RLS en todas las tablas.
- Sin acceso directo anónimo a la tabla de reservas ni a los tokens.
- La creación y gestión pública se realiza mediante RPC estrechas con permisos explícitos.
- Hash de token en base de datos; nunca se persiste el token original.
- La creación vuelve a validar servicio, agenda, excepción, buffers y capacidad dentro de una transacción.
- Advisory locks y trigger de capacidad compartida protegen contra solicitudes simultáneas.
- Las transiciones de estado se validan en PostgreSQL.
- Datos de auditoría no se exponen al rol anónimo.
- Las RPC públicas de creación, consulta de disponibilidad y gestión por token son endpoints intencionales, limitados por validación de servicio/agenda/capacidad y token secreto; no conceden lectura general de las tablas privadas.

## Validaciones ejecutadas
- Migraciones 0023–0029 aplicadas al proyecto Supabase dedicado.
- Consulta de disponibilidad: generó 16 horarios para una agenda temporal de prueba.
- Doble reserva del mismo servicio y horario: rechazada por capacidad.
- Dos servicios distintos sobre el mismo recurso y horario: segundo intento rechazado.
- Reprogramación de reserva confirmada: conservó el estado confirmado.
- Cancelación por token: revocó el token de gestión y conservó una vista de solo lectura del estado cancelado.
- Auditoría: tres eventos esperados (creación, reprogramación y cancelación).
- RPC públicas ejecutadas con rol `anon`: consulta de slots, creación y consulta por token.
- Privilegios directos verificados: `anon` no puede leer ni insertar en `reservations`, ni leer `reservation_access_tokens`.
- Pruebas ejecutadas dentro de transacciones con rollback; no dejaron reservas, reglas ni recursos de prueba en producción.

## Configuración necesaria antes de recibir reservas
1. Crear recursos o usar la agenda general.
2. Cargar reglas semanales con la zona horaria del negocio.
3. Agregar excepciones para feriados, cierres o aperturas especiales.
4. Publicar servicios y activar `requires_booking`.
5. Compartir el enlace público de reservas.

## Límites actuales
- No se envían emails ni WhatsApp: el enlace seguro se muestra al finalizar la solicitud y debe conservarlo el cliente. Integrar un proveedor de notificaciones es una etapa posterior.
- La limitación de abuso se aplica por correo/organización; todavía no hay rate limit por IP ni CAPTCHA.
- No se integra Google Calendar ni calendarios externos.
- La disponibilidad se valida en backend y base de datos; la interfaz no reemplaza esa validación.
