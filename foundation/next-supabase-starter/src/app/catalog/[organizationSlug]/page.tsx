import { notFound } from "next/navigation";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";

type CatalogPageProps = { params: Promise<{ organizationSlug: string }> };

export default async function PublicCatalogPage({ params }: CatalogPageProps) {
  const { organizationSlug } = await params;
  const supabase = await createClient();
  const { data: organization } = await supabase
    .from("organizations")
    .select("id,name,slug")
    .eq("slug", organizationSlug)
    .maybeSingle();

  if (!organization) notFound();

  const [{ data: products }, { data: categories }] = await Promise.all([
    supabase.from("products")
      .select("id,name,slug,description,price,image_url,is_featured,category_id")
      .eq("organization_id", organization.id)
      .eq("is_published", true)
      .eq("status", "active")
      .is("archived_at", null)
      .order("is_featured", { ascending: false })
      .order("name"),
    supabase.from("product_categories")
      .select("id,name")
      .eq("organization_id", organization.id)
      .eq("is_active", true)
      .order("sort_order")
      .order("name"),
  ]);

  const visibleProducts = products ?? [];
  const visibleCategories = categories ?? [];

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 py-12">
      <header className="mb-10 border-b border-slate-200 pb-6">
        <p className="text-sm font-semibold uppercase tracking-widest text-blue-700">Catálogo</p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight">{organization.name}</h1>
        <p className="mt-3 text-slate-600">Productos disponibles.</p>
      </header>
      {visibleCategories.length > 0 && (
        <nav aria-label="Categorías" className="mb-8 flex flex-wrap gap-2">
          {visibleCategories.map((category) => (
            <a key={category.id} href={`#category-${category.id}`} className="rounded-full border border-slate-200 px-4 py-2 text-sm hover:border-blue-600">{category.name}</a>
          ))}
        </nav>
      )}
      {visibleProducts.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500">Todavía no hay productos publicados.</p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleProducts.map((product) => (
            <article key={product.id} id={product.category_id ? `category-${product.category_id}` : undefined} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              {product.image_url ? <Image src={product.image_url} alt={product.name} width={800} height={520} unoptimized className="h-52 w-full object-cover" /> : <div className="flex h-52 items-center justify-center bg-slate-100 text-sm text-slate-400">Sin imagen</div>}
              <div className="p-5">
                {product.is_featured && <span className="text-xs font-semibold uppercase tracking-wide text-blue-700">Destacado</span>}
                <h2 className="mt-1 text-lg font-semibold">{product.name}</h2>
                {product.description && <p className="mt-2 line-clamp-3 text-sm text-slate-600">{product.description}</p>}
                <p className="mt-4 text-xl font-bold">{new Intl.NumberFormat("es-AR", { style: "currency", currency: process.env.NEXT_PUBLIC_DEFAULT_CURRENCY ?? "ARS" }).format(Number(product.price))}</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
