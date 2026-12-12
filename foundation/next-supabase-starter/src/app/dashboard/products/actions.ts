"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOrganizationPermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { productInputSchema, updateProductSchema } from "@/lib/products/schema";

function value(formData: FormData, key: string): string {
  const entry = formData.get(key);
  return typeof entry === "string" ? entry : "";
}

async function requireUser() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/login");
  return { supabase, user: data.user };
}

function toRecord(input: ReturnType<typeof productInputSchema.parse>) {
  return {
    organization_id: input.organizationId,
    category_id: input.categoryId || null,
    product_type: input.productType,
    name: input.name,
    slug: input.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    description: input.description || null,
    sku: input.sku || null,
    barcode: input.barcode || null,
    price: input.price,
    cost: input.cost === "" ? null : input.cost,
    tax_rate: input.taxRate,
    discount_rate: input.discountRate,
    image_url: input.imageUrl || null,
    status: input.status,
    is_published: input.isPublished === "true",
    is_featured: input.isFeatured === "true",
  };
}

function parse(formData: FormData) {
  const result = productInputSchema.safeParse({
    organizationId: value(formData, "organizationId"),
    name: value(formData, "name"),
    categoryId: value(formData, "categoryId"),
    productType: value(formData, "productType"),
    description: value(formData, "description"),
    sku: value(formData, "sku"),
    barcode: value(formData, "barcode"),
    price: value(formData, "price"),
    cost: value(formData, "cost"),
    taxRate: value(formData, "taxRate"),
    discountRate: value(formData, "discountRate"),
    imageUrl: value(formData, "imageUrl"),
    status: value(formData, "status"),
    isPublished: value(formData, "isPublished"),
    isFeatured: value(formData, "isFeatured"),
  });
  if (!result.success) throw new Error(result.error.issues[0]?.message ?? "Datos de producto inválidos.");
  return result.data;
}

export async function createProductCategory(formData: FormData) {
  const organizationId = value(formData, "organizationId");
  const name = value(formData, "name").trim().slice(0, 80);
  if (!/^[0-9a-f-]{36}$/i.test(organizationId) || !name) throw new Error("Categoría inválida.");
  const { supabase, user } = await requireUser();
  await requireOrganizationPermission(organizationId, "products.create");
  const slug = name.toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const { error } = await supabase.from("product_categories").insert({ organization_id: organizationId, name, slug, created_by: user.id });
  if (error) throw new Error(error.code === "23505" ? "Ya existe esa categoría." : "No se pudo crear la categoría.");
  revalidatePath("/dashboard/products");
  redirect("/dashboard/products");
}

export async function createProduct(formData: FormData) {
  const input = parse(formData);
  const { supabase, user } = await requireUser();
  await requireOrganizationPermission(input.organizationId, "products.create");
  const { error } = await supabase.from("products").insert({ ...toRecord(input), created_by: user.id });
  if (error) throw new Error(error.code === "23505" ? "Ya existe un producto con ese SKU o nombre." : "No se pudo crear el producto.");
  revalidatePath("/dashboard/products");
  redirect("/dashboard/products");
}

export async function updateProduct(formData: FormData) {
  const input = updateProductSchema.parse({ ...Object.fromEntries(formData), organizationId: value(formData, "organizationId"), productId: value(formData, "productId") });
  const { supabase } = await requireUser();
  await requireOrganizationPermission(input.organizationId, "products.update");
  const { productId, ...data } = input;
  const { error } = await supabase.from("products").update(toRecord(data)).eq("id", productId).eq("organization_id", input.organizationId);
  if (error) throw new Error(error.code === "23505" ? "Ya existe un producto con ese SKU o nombre." : "No se pudo actualizar el producto.");
  revalidatePath("/dashboard/products");
  redirect("/dashboard/products");
}

export async function archiveProduct(formData: FormData) {
  const organizationId = value(formData, "organizationId");
  const productId = value(formData, "productId");
  if (!/^[0-9a-f-]{36}$/i.test(organizationId) || !/^[0-9a-f-]{36}$/i.test(productId)) throw new Error("Identificadores inválidos.");
  const { supabase } = await requireUser();
  await requireOrganizationPermission(organizationId, "products.update");
  const { error } = await supabase.from("products").update({ archived_at: new Date().toISOString(), is_published: false }).eq("id", productId).eq("organization_id", organizationId);
  if (error) throw new Error("No se pudo archivar el producto.");
  revalidatePath("/dashboard/products");
  redirect("/dashboard/products");
}
