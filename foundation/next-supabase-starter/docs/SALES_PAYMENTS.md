# Módulos Ventas y Pagos

## Alcance de esta versión

### Ventas
- Emisión de una venta desde un pedido confirmado, en preparación, listo o completado.
- Una venta por pedido, con emisión idempotente.
- Snapshot de cliente, artículos, variantes, SKU, cantidades, precios, descuentos, impuestos y total.
- Anulación con motivo, solo cuando no existan pagos pendientes ni saldo neto cobrado.
- Trazabilidad de emisión, anulación y movimientos de pago.
- Consulta administrativa y portal de compras del cliente autenticado.

Una venta es un registro comercial. **No es una factura fiscal ni un comprobante legal**. La integración con facturación electrónica debe ser un módulo separado, parametrizado por país y proveedor fiscal.

### Pagos
- Libro de transacciones inmutable: cobros y reembolsos.
- Pagos completos o parciales.
- Estados: pendiente, aprobado, rechazado y cancelado.
- Medios: efectivo, transferencia, débito, crédito, billetera digital y otros.
- Referencia externa opcional.
- Clave de idempotencia por organización para evitar duplicados por reintentos.
- Confirmación de movimientos pendientes con validación transaccional de saldo.
- Reembolsos parciales o totales, limitados al importe neto efectivamente cobrado.
- Saldo y estado de pago calculados desde el libro de transacciones exitosas.

## Modelo de datos

- `sales`: cabecera de venta y snapshot del pedido.
- `sale_items`: líneas históricas copiadas desde `order_items`.
- `payment_transactions`: cobros y reembolsos; no se borran ni se editan directamente.
- `sales_audit_log`: emisión, anulación, registro de pago y cambios de estado.
- `sale_payment_summary`: vista `security_invoker` con cobrado neto, saldo y estado.

## Reglas de negocio

1. Solo pedidos confirmados o posteriores pueden convertirse en venta.
2. La restricción única por organización/pedido evita ventas duplicadas.
3. El servidor copia precios y totales del pedido; el cliente no puede imponer importes.
4. Los cobros confirmados no pueden superar el saldo pendiente.
5. Los reembolsos confirmados no pueden superar el neto efectivamente cobrado.
6. Los movimientos pendientes no alteran el saldo hasta su confirmación.
7. La anulación requiere saldo neto cero y ausencia de pagos pendientes.
8. Una vez confirmada una transacción, no se edita ni elimina: se registra un movimiento compensatorio.
9. El campo histórico `orders.payment_status` se sincroniza desde el libro de pagos; al emitir una venta, se bloquea la edición manual del estado de pago del pedido.
10. Los pedidos con un estado de pago manual previo distinto de `unpaid` requieren conciliación antes de emitir una venta.
11. La primera versión solo registra movimientos manuales. Un movimiento marcado como confirmado representa dinero efectivamente recibido o devuelto fuera de la aplicación.

## Seguridad

- RLS habilitado en las cuatro tablas.
- Lectura limitada por organización y permisos; el cliente solo ve ventas y pagos vinculados a su usuario autenticado.
- Escrituras directas revocadas para `anon` y `authenticated`.
- RPC con `SECURITY DEFINER`, `search_path` vacío, validación de `auth.uid()` y permisos por organización.
- RPC revocadas a `PUBLIC` y `anon`, ejecutables solo por `authenticated`.
- Vista de resumen con `security_invoker = true`.

## Rutas

- Administración: `/dashboard/sales`
- Administración: `/dashboard/payments`
- Portal cliente: `/portal/sales`

## Fuera de alcance

- Mercado Pago, Stripe, PayPal u otros cobros online.
- Webhooks firmados y conciliación automática con proveedores.
- Facturación electrónica, AFIP/ARCA u otros sistemas fiscales.
- Cuotas financieras, liquidaciones de tarjetas, comisiones y contracargos.
- Gestión de caja, cierres de turno y arqueos.
- Monedas múltiples por venta o conversión cambiaria.
- Venta directa sin pedido de origen.

Las pasarelas requieren seleccionar proveedor, configurar credenciales como secretos de servidor, definir URLs de retorno, validar firmas de webhook e implementar idempotencia por evento antes de habilitar cobros reales.

## Validación ejecutada

- Migración `sales_payments_module` aplicada al proyecto Supabase dedicado.
- Cuatro tablas con RLS y políticas de lectura.
- RPC de emisión, anulación, registro y transición de pago: ejecución denegada a `anon` y permitida a `authenticated`.
- `sales_payments_smoke.sql` con rollback: emisión idempotente, snapshots, pagos parciales, pago total, aprobación de pendientes, reembolsos, resumen de saldo, sincronización del estado de pago del pedido, bloqueo de actualización manual, anulación y rollback de stock.
- `sales_payments_rls_smoke.sql`: identidad no miembro sin acceso a filas; escrituras directas y RPC anónimas denegadas.
- Prueba RLS con identidad no miembro: cero filas visibles en ventas, artículos, pagos y vista de resumen.
- Los tests no dejaron ventas ni pagos persistidos.
- GitHub Actions run `48961927375`: lint, typecheck y build de producción correctos para el código de esta etapa.
- Preview no creado: Vercel respondió HTTP 402 por superar la cuota diaria de deployments (reintento en 24 horas).
- Prueba autenticada de navegador pendiente; no se modificó Deployment Protection.
