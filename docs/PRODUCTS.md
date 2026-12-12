# Módulo Productos

## Alcance implementado
- Catálogo por organización con aislamiento RLS.
- Categorías con nombre y slug únicos por organización.
- Productos físicos y digitales.
- Nombre, descripción, SKU, código de barras, categoría e imagen por URL.
- Precio, costo, tasa impositiva y descuento con NUMERIC.
- Estado activo/inactivo, publicación y destacado.
- Búsqueda por nombre/SKU/código de barras y filtros por estado/categoría.
- Archivado lógico.
- Bucket público `product-images` con escritura y borrado limitados por organización y permiso.

## Permisos
- `products.read`
- `products.create`
- `products.update`
- `products.delete`

Los roles owner/admin heredan permisos desde RBAC. Otros roles requieren permisos explícitos por organización.

## Rutas
- `/dashboard/products`

## Migración
- `supabase/migrations/0015_products_module.sql`

## Pendiente antes de declarar disponible
- Aplicar la migración al proyecto Supabase dedicado y verificar RLS en vivo.
- Ejecutar pruebas de aislamiento entre organizaciones.
- Completar carga de archivos desde la interfaz (el formulario actual acepta URL de imagen; el bucket ya está preparado).
- CRUD completo de categorías.
- Variantes y atributos de productos.
- Portal público de catálogo y filtros públicos.
- Pruebas automatizadas unitarias, integración y E2E.

No activar `products` como módulo disponible hasta completar estas verificaciones.
