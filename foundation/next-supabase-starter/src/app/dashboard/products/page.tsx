import { redirect } from "next/navigation";
import { hasOrganizationPermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { ProductsManager } from "./products-manager";

type SearchParams = Promise<{ org?: string; q?: string; status?: string; category?: string }>;
type VariantRow = {
  id: string; product_id: string; name: string; sku: string | null;
  attributes: Record<string, string>; price_override: number | null;
  stock_quantity: number | null; is_active: boolean;
};

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: auth, error } = await supabase.auth.getUser();
  if (error || !auth.user) redirect("/login");

  const { data: isPlatformAdmin } = await supabase.rpc("is_platform_admin");
  const { data: memberships } = await supabase.from("organization_members")
    .select("organization_id").eq("user_id", auth.user.id);
  const ids = (memberships ?? []).map((item) => item.organization_id);
  const orgQuery = supabase.from("organizations").select("id, name").order("created_at");
  const { data: orgData } = isPlatformAdmin ? await orgQuery : await orgQuery.in("id", ids);
  const organizations = orgData ?? [];
  if (!organizations.length) return <main className="mx-auto max-w-5xl px-6 py-12"><h1 className="text-3xl font-semibold">Productos</h1><p className="mt-3 text-slate-600">No tenés organizaciones disponibles.</p></main>;

  const organization = organizations.find((item) => item.id === params.org) ?? organizations[0];
  const canRead = await hasOrganizationPermission(organization.id, "products.read");
  if (!canRead) return <main className="mx-auto max-w-5xl px-6 py-12"><h1 className="text-3xl font-semibold">Catálogo</h1><p className="mt-2 text-slate-600">No tenés permisos para administrar productos.</p></main>;

  const canCreate = await hasOrganizationPermission(organization.id, "products.create");
  const canUpdate = await hasOrganizationPermission(organization.id, "products.update");
  const canDelete = await hasOrganizationPermission(organization.id, "products.delete");
  const query = (params.q ?? "").trim().slice(0, 80).replace(/[%,.*()\\"]/g, " ");
  const status = ["active", "inactive"].includes(params.status ?? "") ? params.status! : "";
  const category = params.category ?? "";

  const [{ data: products, error: productsError }, { data: categories }] = await Promise.all([
    (() => {
      let request = supabase.from("products")
        .select("id,name,slug,product_type,description,sku,barcode,price,cost,tax_rate,discount_rate,image_url,status,is_published,is_featured,category_id,created_at")
        .eq("organization_id", organization.id).is("archived_at", null)
        .order("created_at", { ascending: false });
      if (status) request = request.eq("status", status);
      if (category) request = request.eq("category_id", category);
      if (query) request = request.or(`name.ilike.%${query}%,sku.ilike.%${query}%,barcode.ilike.%${query}%`);
      return request.limit(100);
    })(),
    supabase.from("product_categories").select("id,name")
      .eq("organization_id", organization.id).eq("is_active", true)
      .order("sort_order").order("name"),
  ]);

  const productRows = products ?? [];
  const productIds = productRows.map((product) => product.id);
  const variants: VariantRow[] = productIds.length
    ? ((await supabase.from("product_variants")
        .select("id,product_id,name,sku,attributes,price_override,stock_quantity,is_active")
        .eq("organization_id", organization.id).in("product_id", productIds)
        .eq("is_active", true).order("name")).data ?? [])
    : [];

  const variantsByProduct = new Map<string, VariantRow[]>();
  for (const variant of variants) {
    const current = variantsByProduct.get(variant.product_id) ?? [];
    current.push(variant);
    variantsByProduct.set(variant.product_id, current);
  }
  const productsWithVariants = productRows.map((product) => ({
    ...product, variants: variantsByProduct.get(product.id) ?? [],
  }));

  return <ProductsManager
    products={productsWithVariants}
    categories={categories ?? []}
    organizations={organizations}
    organizationId={organization.id}
    canCreate={canCreate}
    canUpdate={canUpdate}
    canDelete={canDelete}
    query={params.q ?? ""}
    status={status}
    category={category}
    currency={process.env.NEXT_PUBLIC_DEFAULT_CURRENCY ?? "ARS"}
    error={productsError ? "No se pudo cargar el catálogo." : undefined}
  />;
}
