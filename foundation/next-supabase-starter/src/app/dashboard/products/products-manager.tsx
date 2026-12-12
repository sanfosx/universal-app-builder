"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  archiveProduct, createProduct, updateProduct, createProductCategory,
  updateProductCategory, archiveProductCategory, createProductVariant,
  updateProductVariant, archiveProductVariant,
} from "./actions";
import { ProductImageField } from "./product-image-field";

type Category = { id: string; name: string };
type Variant = {
  id: string; product_id: string; name: string; sku: string | null;
  attributes: Record<string, string>; price_override: number | null;
  stock_quantity: number | null; is_active: boolean;
};
type Product = {
  id: string; name: string; slug: string; product_type: "physical" | "digital"; description: string | null;
  sku: string | null; barcode: string | null; price: number; stock_quantity: number | null; cost: number | null; tax_rate: number;
  discount_rate: number; image_url: string | null; status: "active" | "inactive"; is_published: boolean;
  is_featured: boolean; category_id: string | null; created_at: string; variants: Variant[];
};
type Organization = { id: string; name: string };

const field = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";

function ProductFields({ product, categories, organizationId }: {
  product?: Product; categories: Category[]; organizationId: string;
}) {
  return <>
    <label className="grid gap-1 text-sm font-medium">Nombre<input required name="name" maxLength={160} defaultValue={product?.name ?? ""} className={field} /></label>
    <label className="grid gap-1 text-sm font-medium">Categoría<select name="categoryId" defaultValue={product?.category_id ?? ""} className={field}><option value="">Sin categoría</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    <label className="grid gap-1 text-sm font-medium">Tipo<select name="productType" defaultValue={product?.product_type ?? "physical"} className={field}><option value="physical">Físico</option><option value="digital">Digital</option></select></label>
    <label className="grid gap-1 text-sm font-medium">SKU<input name="sku" maxLength={80} defaultValue={product?.sku ?? ""} className={field} /></label>
    <label className="grid gap-1 text-sm font-medium">Código de barras<input name="barcode" maxLength={80} defaultValue={product?.barcode ?? ""} className={field} /></label>
    <label className="grid gap-1 text-sm font-medium">Precio<input required name="price" type="number" min="0" step="0.01" defaultValue={product?.price ?? 0} className={field} /></label>
    <label className="grid gap-1 text-sm font-medium">Stock (vacío = sin control)<input name="stockQuantity" type="number" min="0" max="100000000" step="1" defaultValue={product?.stock_quantity ?? ""} className={field} /></label>
    <label className="grid gap-1 text-sm font-medium">Costo<input name="cost" type="number" min="0" step="0.01" defaultValue={product?.cost ?? ""} className={field} /></label>
    <label className="grid gap-1 text-sm font-medium">Impuesto (%)<input name="taxRate" type="number" min="0" max="100" step="0.01" defaultValue={product?.tax_rate ?? 0} className={field} /></label>
    <label className="grid gap-1 text-sm font-medium">Descuento (%)<input name="discountRate" type="number" min="0" max="100" step="0.01" defaultValue={product?.discount_rate ?? 0} className={field} /></label>
    <ProductImageField organizationId={organizationId} defaultValue={product?.image_url ?? ""} />
    <label className="grid gap-1 text-sm font-medium md:col-span-2">Descripción<textarea name="description" maxLength={5000} rows={3} defaultValue={product?.description ?? ""} className={field} /></label>
    <label className="grid gap-1 text-sm font-medium">Publicación<select name="isPublished" defaultValue={String(product?.is_published ?? false)} className={field}><option value="false">Borrador</option><option value="true">Publicado</option></select></label>
    <label className="grid gap-1 text-sm font-medium">Destacado<select name="isFeatured" defaultValue={String(product?.is_featured ?? false)} className={field}><option value="false">No</option><option value="true">Sí</option></select></label>
    <label className="grid gap-1 text-sm font-medium">Estado<select name="status" defaultValue={product?.status ?? "active"} className={field}><option value="active">Activo</option><option value="inactive">Inactivo</option></select></label>
  </>;
}

function VariantFields({ variant }: { variant?: Variant }) {
  return <>
    <label className="grid gap-1 text-sm">Nombre<input name="name" required maxLength={120} defaultValue={variant?.name ?? ""} className={field} /></label>
    <label className="grid gap-1 text-sm">SKU<input name="sku" maxLength={80} defaultValue={variant?.sku ?? ""} className={field} /></label>
    <label className="grid gap-1 text-sm">Precio alternativo<input name="priceOverride" type="number" min="0" step="0.01" defaultValue={variant?.price_override ?? ""} className={field} /></label>
    <label className="grid gap-1 text-sm">Stock<input name="stockQuantity" type="number" min="0" step="1" defaultValue={variant?.stock_quantity ?? ""} className={field} /></label>
    <label className="grid gap-1 text-sm md:col-span-2">Atributos (JSON)<input name="attributes" defaultValue={JSON.stringify(variant?.attributes ?? {})} className={field} placeholder='{"color":"Negro","talle":"M"}' /></label>
  </>;
}

export function ProductsManager({ products, categories, organizations, organizationId, canCreate, canUpdate, query, status, category, currency, error }: {
  products: Product[]; categories: Category[]; organizations: Organization[]; organizationId: string;
  canCreate: boolean; canUpdate: boolean; query: string; status: string;
  category: string; currency: string; error?: string;
}) {
  const router = useRouter();
  const [term, setTerm] = useState(query);
  function navigate(next: Record<string, string>) {
    const params = new URLSearchParams({ org: organizationId, q: query, status, category });
    for (const [key, value] of Object.entries(next)) { if (value) params.set(key, value); else params.delete(key); }
    router.push(`/dashboard/products?${params.toString()}`);
  }
  const money = new Intl.NumberFormat("es-AR", { style: "currency", currency });

  return <main className="mx-auto min-h-screen max-w-6xl px-6 py-10">
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
      <div><a href="/dashboard" className="text-sm font-medium text-blue-700 hover:underline">← Panel</a><h1 className="mt-3 text-3xl font-semibold tracking-tight">Productos</h1><p className="mt-2 text-slate-600">Catálogo, precios, variantes y publicación.</p></div>
      <p className="text-sm text-slate-500">{products.length} productos</p>
    </header>

    {organizations.length > 1 && <label className="mb-6 grid max-w-sm gap-1 text-sm font-medium">Organización<select value={organizationId} onChange={(e) => navigate({ org: e.target.value })} className={field}>{organizations.map((org) => <option key={org.id} value={org.id}>{org.name}</option>)}</select></label>}

    {canCreate && <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="text-lg font-semibold">Nuevo producto</h2>
      <form action={createProduct} className="mt-5 grid gap-4 md:grid-cols-2">
        <input type="hidden" name="organizationId" value={organizationId} />
        <ProductFields categories={categories} organizationId={organizationId} />
        <button className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 md:col-span-2">Guardar producto</button>
      </form>
    </section>}

    {(canCreate || canUpdate) && <section className="mb-8 rounded-2xl border border-slate-200 p-5">
      <h2 className="font-semibold">Categorías</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {categories.map((item) => <div key={item.id} className="rounded-lg border border-slate-200 p-3">
          <form action={updateProductCategory} className="flex flex-wrap gap-2">
            <input type="hidden" name="organizationId" value={organizationId} />
            <input type="hidden" name="categoryId" value={item.id} />
            <input name="name" required maxLength={80} defaultValue={item.name} className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" disabled={!canUpdate} />
            {canUpdate && <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm">Guardar</button>}
          </form>
          {canUpdate && <form action={archiveProductCategory} className="mt-2">
            <input type="hidden" name="organizationId" value={organizationId} /><input type="hidden" name="categoryId" value={item.id} />
            <button className="text-xs text-red-700 underline">Desactivar</button>
          </form>}
        </div>)}
      </div>
      {canCreate && <form action={createProductCategory} className="mt-4 flex flex-wrap gap-2">
        <input type="hidden" name="organizationId" value={organizationId}/>
        <input name="name" required maxLength={80} placeholder="Nueva categoría" className="min-w-60 rounded-lg border border-slate-300 px-3 py-2 text-sm"/>
        <button className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium">Crear categoría</button>
      </form>}
    </section>}

    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><h2 className="text-lg font-semibold">Listado</h2><div className="flex flex-wrap gap-2">
        <input value={term} onChange={(e) => setTerm(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") navigate({ q: term }); }} placeholder="Buscar nombre o SKU" className="rounded-lg border border-slate-300 px-3 py-2 text-sm"/>
        <button onClick={() => navigate({ q: term })} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Buscar</button>
        <select value={status} onChange={(e) => navigate({ status: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="">Todos</option><option value="active">Activos</option><option value="inactive">Inactivos</option></select>
        <select value={category} onChange={(e) => navigate({ category: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="">Todas las categorías</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      </div></div>
      {error ? <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p> : products.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center"><h3 className="font-semibold">No hay productos</h3><p className="mt-2 text-sm text-slate-500">Agregá el primer producto o modificá los filtros.</p></div> :
        <div className="grid gap-4 md:grid-cols-2">{products.map((product) => <article key={product.id} className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex gap-4">{product.image_url ? <Image src={product.image_url} alt={product.name} width={80} height={80} unoptimized className="h-20 w-20 rounded-lg object-cover"/> : <div className="flex h-20 w-20 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-400">Sin imagen</div>}<div className="min-w-0 flex-1"><h3 className="font-semibold">{product.name}</h3><p className="mt-1 text-sm text-slate-500">{product.sku ?? "Sin SKU"} · {product.product_type === "physical" ? "Físico" : "Digital"}</p><p className="mt-2 font-semibold">{money.format(Number(product.price))}</p><p className="text-xs text-slate-500">{product.is_published ? "Publicado" : "No publicado"} · {product.status === "active" ? "Activo" : "Inactivo"}</p></div></div>
          {canUpdate && <form action={updateProduct} className="mt-5 grid gap-3 border-t border-slate-100 pt-4 md:grid-cols-2"><input type="hidden" name="organizationId" value={organizationId}/><input type="hidden" name="productId" value={product.id}/><ProductFields product={product} categories={categories} organizationId={organizationId}/><button className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium md:col-span-2">Guardar cambios</button></form>}
          {(canCreate || canUpdate) && <section className="mt-5 border-t border-slate-100 pt-4">
            <h4 className="text-sm font-semibold">Variantes ({product.variants.length})</h4>
            {product.variants.map((variant) => <div key={variant.id} className="mt-3 rounded-lg bg-slate-50 p-3">
              <form action={updateProductVariant} className="grid gap-2 sm:grid-cols-2">
                <input type="hidden" name="organizationId" value={organizationId}/><input type="hidden" name="variantId" value={variant.id}/>
                <VariantFields variant={variant}/>
                {canUpdate && <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2">Guardar variante</button>}
              </form>
              {canUpdate && <form action={archiveProductVariant} className="mt-2"><input type="hidden" name="organizationId" value={organizationId}/><input type="hidden" name="variantId" value={variant.id}/><button className="text-xs text-red-700 underline">Desactivar variante</button></form>}
            </div>)}
            {canCreate && <form action={createProductVariant} className="mt-3 grid gap-2 rounded-lg border border-dashed border-slate-300 p-3 sm:grid-cols-2">
              <input type="hidden" name="organizationId" value={organizationId}/><input type="hidden" name="productId" value={product.id}/>
              <VariantFields/><button className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white sm:col-span-2">Agregar variante</button>
            </form>}
          </section>}
          {canUpdate && <form action={archiveProduct} className="mt-3"><input type="hidden" name="organizationId" value={organizationId}/><input type="hidden" name="productId" value={product.id}/><button className="text-sm font-medium text-red-700 hover:underline">Archivar producto</button></form>}
        </article>)}</div>}
    </section>
  </main>;
}
