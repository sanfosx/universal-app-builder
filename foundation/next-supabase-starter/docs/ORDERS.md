# Módulo Pedidos

## Alcance de la primera versión

El módulo administra pedidos de productos dentro de una organización. Está desacoplado del rubro y reutiliza las entidades existentes de Clientes, Productos y Variantes.

- Alta de pedidos desde el panel administrativo.
- Uno o varios artículos por pedido.
- Snapshot de nombre, SKU, variante, precio, impuesto y descuento al momento de la compra.
- Cálculo de subtotal, descuentos, impuestos y total en PostgreSQL.
- Estados operativos: pendiente, confirmado, en preparación, listo, completado y cancelado.
- Estados de pago informativos: sin pagar, parcial, pagado y reembolsado.
- Modalidad: retiro, entrega, digital o no aplica.
- Historial de cambios de estado y pago.
- Consulta de pedidos desde el portal de clientes con cuenta vinculada.
- Movimientos de stock y descuento atómico al confirmar pedidos.
- Restauración del stock al cancelar un pedido confirmado antes de comenzar su preparación.
- Aislamiento por organización y permisos RBAC.

## Modelo de datos

- `orders`: cabecera, cliente y snapshot de contacto, totales, estado y modalidad.
- `order_items`: artículos y valores históricos.
- `order_status_history`: trazabilidad de estado y pago.
- `inventory_movements`: libro de movimientos de inventario generado por pedidos.
- `products.stock_quantity` y `product_variants.stock_quantity`: stock opcional. `NULL` significa que el artículo no controla existencias.

Los artículos de un pedido conservan los datos y precios originales aunque el catálogo cambie después.

## Reglas de negocio

1. Los precios, impuestos y descuentos se consultan desde el catálogo en PostgreSQL. El navegador no puede imponer importes.
2. Crear pedidos es una operación transaccional mediante `create_order`.
3. El pedido nace en `pending`; no descuenta stock.
4. La transición a `confirmed` bloquea las filas de stock y descuenta cantidades dentro de la misma transacción. Si falta stock, se rechaza toda la operación.
5. Cancelar un pedido confirmado devuelve las cantidades descontadas y genera movimientos compensatorios.
6. Una vez en preparación, el pedido no se puede cancelar mediante la máquina de estados inicial.
7. Antes de emitir una venta, el estado de pago del pedido puede registrarse manualmente como dato informativo. Después de emitir la venta, el libro de pagos pasa a ser la fuente de verdad y sincroniza automáticamente `orders.payment_status`; la actualización manual queda bloqueada para ese pedido. Ningún estado procesa cobros por sí mismo.
8. El acceso del cliente requiere una cuenta autenticada vinculada a su ficha mediante `customers.linked_user_id`.

## Permisos

- `orders.read`
- `orders.create`
- `orders.update`
- `inventory.read`

Owner y admin heredan todos los permisos de la organización. Staff recibe los permisos de pedidos e inventario de lectura por defecto.

## Rutas

- Administración: `/dashboard/orders`
- Portal del cliente: `/portal/orders`

## Seguridad

Las tablas tienen RLS y no aceptan escrituras directas desde clientes autenticados. Las operaciones de alta, transición de estado y actualización informativa de pago pasan por funciones RPC `SECURITY DEFINER` con `search_path` fijo, comprobación de `auth.uid()`, permiso de organización y ejecución revocada a `PUBLIC` y `anon`.

Las tablas nuevas reciben permisos explícitos de lectura para `authenticated`; no se presupone exposición automática a la Data API.

## Validación ejecutada

- Migración `orders_module` aplicada y registrada en Supabase.
- RLS habilitado en las cuatro tablas del módulo y cuatro políticas de lectura verificadas.
- RPC `create_order`, `transition_order` y `update_order_payment_status`: `EXECUTE` disponible para `authenticated`, denegado a `anon`.
- Smoke test SQL ejecutado correctamente con `ROLLBACK`: cálculo de total, confirmación, descuento de stock, cancelación, devolución de stock y movimientos compensatorios.
- Prueba RLS con identidad no miembro: cero pedidos visibles y permiso `orders.read` denegado.
- GitHub Actions: lint, typecheck y build aprobados.
- Preview Vercel en estado `READY`.
- No se completó una prueba autenticada de navegador: el preview responde con Deployment Protection (403) a clientes sin sesión Vercel. No se deshabilitó la protección.
- En la base existen dos pedidos previos de la cuenta administradora (uno cancelado y uno pendiente); se conservaron intactos. No hay movimientos de inventario persistidos.

## Fuera de alcance

- Checkout público y carrito anónimo.
- Enlaces mágicos de consulta/modificación para invitados.
- Integraciones de cobro (Mercado Pago, Stripe, etc.).
- Conciliación automática y reembolsos reales.
- Gestión avanzada de depósitos, lotes, múltiples almacenes y proveedores.
- Envíos con tracking externo y notificaciones automáticas.
- Edición de líneas luego de confirmar el pedido.

Estos puntos deben diseñarse como módulos o extensiones independientes antes de habilitar Ventas y Pagos.
