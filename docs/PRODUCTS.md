# Módulo Productos

<badge>Disponible en la foundation</badge>

## Funcionalidad incluida

- Catálogo administrativo por organización con aislamiento RLS.
- Categorías: alta, edición y desactivación lógica.
- Productos físicos y digitales.
- Datos comerciales: nombre, descripción, SKU, código de barras, categoría, precio, costo, impuesto y descuento.
- Estado activo/inactivo, publicación y destacado.
- Variantes por producto con SKU, atributos JSON, precio alternativo y stock.
- Imágenes: URL externa o carga directa al bucket Supabase Storage.
- Archivado lógico de productos.
- Búsqueda por nombre/SKU/código de barras y filtros por estado/categoría.
- Catálogo público en `/catalog/{organizationSlug}`; solo muestra productos activos, publicados y no archivados.
- Moneda de presentación configurable mediante `NEXT_PUBLIC_DEFAULT_CURRENCY` (por defecto ARS).

## Rutas

- Administración: `/dashboard/products`
- Catálogo público: `/catalog/{organizationSlug}`

## Migraciones

1. `0015_products_module.sql`: categorías, productos, variantes, RLS y Storage.
2. `0016_public_products_catalog.sql`: lectura pública filtrada por publicación.
3. `0017_harden_public_product_catalog.sql`: permisos de columnas públicas e índices.
4. `0019_secure_public_catalog_policy_helpers.sql`: funciones booleanas restringidas para políticas públicas compartidas.
5. `0020_remove_legacy_services_org_policy.sql`: elimina una política redundante de organizaciones.
6. `0021_move_public_catalog_helpers_private.sql`: mueve los predicados internos al esquema privado no expuesto por la API.
7. `0022_allow_catalog_image_create_uploads.sql`: permite que el permiso de alta cargue imágenes al crear registros.

## Permisos

- `products.read`
- `products.create`
- `products.update`
- `products.delete`

Los roles owner/admin heredan todos los permisos. Staff/customer requieren permisos explícitos por organización. Las acciones del servidor vuelven a validar permisos y RLS aplica como segunda barrera.

## Seguridad de Storage y catálogo

- Bucket `product-images` público solo para descarga de imágenes.
- Carga, actualización y borrado de objetos limitados a la carpeta UUID de la organización y al permiso `products.update`.
- El rol anon solo puede leer las columnas necesarias para el catálogo público.
- Se verificó que anon no puede leer `cost` ni `created_by`.
- La política pública solo permite productos publicados, activos y no archivados.

## Verificaciones realizadas en Supabase

Proyecto dedicado: `osupgswxdsskeqgdvbjp`.

- Tablas creadas: `product_categories`, `products`, `product_variants`.
- RLS habilitado y políticas SELECT/INSERT/UPDATE/DELETE comprobadas.
- Owner de la organización demo: 3 productos visibles.
- Usuario autenticado externo: solo 2 productos publicados visibles; el producto borrador no se filtra.
- Rol anon: 2 productos publicados visibles.
- El rol anon no tiene permiso de lectura sobre costo ni creador.
- Datos demo: 2 categorías, 3 productos y 1 variante.

## Validación de código y despliegue

- GitHub Actions run `48942535062`: lint, typecheck y build de producción completados correctamente con el código actual de la foundation.
- Vercel deployment del commit `8f8b1a54437ee69b3c62eab349235fe5c5dc1b96`: `READY`.
- Smoke test SQL ejecutable: `supabase/tests/catalog_rls_smoke.sql`; ejecutado correctamente con roles `authenticated` y `anon` dentro de una transacción con rollback.
- No se ejecutó una prueba E2E de navegador con una sesión real; la autorización se verificó a nivel SQL/RLS.

## Criterios de aceptación

El módulo puede habilitarse para uso administrativo y catálogo público. Antes de liberar una aplicación de negocio real, ejecutar además una prueba E2E de registro/edición/carga de imagen/publicación y validar los permisos del rol staff/customer que se definan para esa aplicación.
