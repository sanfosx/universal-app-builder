"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOrganizationPermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { productInputSchema, updateProductSchema } from "@/lib/products/schema";

function value(formData: FormData, key: string): string {
  const entry = formData.get(key);
  return typeof entry === "string" ? entry.trim() : "";
}

function assertUuid(input: string, label: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input)) {
    throw new Error(`${label} inválido.`);
  }
}

function slugify(input: string) {
  return input.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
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
    slug: `${slugify(input.name) || "producto"}-${crypto.randomUUID().slice(0, 6)}`,
    description: input.description || null,
    sku: input.sku || null,
    barcode: input.barcode || null,
    price: input.price,
    stock_quantity: input.stockQuantity === "" ? null : Number(input.stockQuantity),
    cost: input.cost === "" ? null : input.cost,
    tax_rate: input.taxRate,
    discount_rate: input.discountRate,
    image_url: input.imageUrl || null,
    status: input.status,
    is_published: input.isPublished === "true",
    is_featured: input.isFeatured === "true",
  };
}

function parseProduct(formData: FormData) {
  const result = productInputSchema.safeParse({
    organizationId: value(formData, "organizationId"),
    name: value(formData, "name"),
    categoryId: value(formData, "categoryId"),
    productType: value(formData, "productType"),
    description: value(formData, "description"),
    sku: value(formData, "sku"),
    barcode: value(formData, "barcode"),
    price: value(formData, "price"),
    stockQuantity: value(formData, "stockQuantity"),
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
  const name = value(formData, "name").slice(0, 80);
  assertUuid(organizationId, "Organización");
  if (!name) throw new Error("El nombre de categoría es obligatorio.");
  const { supabase, user } = await requireUser();
  await requireOrganizationPermission(organizationId, "products.create");
  const { error } = await supabase.from("product_categories").insert({
    organization_id: organizationId, name, slug: slugify(name), created_by: user.id,
  });
  if (error) throw new Error(error.code === "23505" ? "Ya existe esa categoría." : "No se pudo crear la categoría.");
  revalidatePath("/dashboard/products");
  redirect("/dashboard/products");
}

export async function updateProductCategory(formData: FormData) {
  const organizationId = value(formData, "organizationId");
  const categoryId = value(formData, "categoryId");
  const name = value(formData, "name").slice(0, 80);
  assertUuid(organizationId, "Organización");
  assertUuid(categoryId, "Categoría");
  if (!name) throw new Error("El nombre de categoría es obligatorio.");
  const { supabase } = await requireUser();
  await requireOrganizationPermission(organizationId, "products.update");
  const { error } = await supabase.from("product_categories")
    .update({ name, slug: slugify(name) }).eq("id", categoryId).eq("organization_id", organizationId);
  if (error) throw new Error(error.code === "23505" ? "Ya existe otra categoría con ese nombre." : "No se pudo actualizar la categoría.");
  revalidatePath("/dashboard/products");
  redirect("/dashboard/products");
}

export async function archiveProductCategory(formData: FormData) {
  const organizationId = value(formData, "organizationId");
  const categoryId = value(formData, "categoryId");
  assertUuid(organizationId, "Organización");
  assertUuid(categoryId, "Categoría");
  const { supabase } = await requireUser();
  await requireOrganizationPermission(organizationId, "products.update");
  const { error } = await supabase.from("product_categories")
    .update({ is_active: false }).eq("id", categoryId).eq("organization_id", organizationId);
  if (error) throw new Error("No se pudo desactivar la categoría.");
  revalidatePath("/dashboard/products");
  redirect("/dashboard/products");
}

export async function createProduct(formData: FormData) {
  const input = parseProduct(formData);
  const { supabase, user } = await requireUser();
  await requireOrganizationPermission(input.organizationId, "products.create");
  const { error } = await supabase.from("products").insert({ ...toRecord(input), created_by: user.id });
  if (error) throw new Error(error.code === "23505" ? "Ya existe un producto con ese SKU." : "No se pudo crear el producto.");
  revalidatePath("/dashboard/products");
  redirect("/dashboard/products");
}

export async function updateProduct(formData: FormData) {
  const input = updateProductSchema.parse({
    ...Object.fromEntries(formData),
    organizationId: value(formData, "organizationId"),
    productId: value(formData, "productId"),
  });
  const { supabase } = await requireUser();
  await requireOrganizationPermission(input.organizationId, "products.update");
  const { productId, ...data } = input;
  const { error } = await supabase.from("products").update(toRecord(data))
    .eq("id", productId).eq("organization_id", input.organizationId);
  if (error) throw new Error(error.code === "23505" ? "Ya existe un producto con ese SKU." : "No se pudo actualizar el producto.");
  revalidatePath("/dashboard/products");
  redirect("/dashboard/products");
}

export async function archiveProduct(formData: FormData) {
  const organizationId = value(formData, "organizationId");
  const productId = value(formData, "productId");
  assertUuid(organizationId, "Organización");
  assertUuid(productId, "Producto");
  const { supabase } = await requireUser();
  await requireOrganizationPermission(organizationId, "products.update");
  const { error } = await supabase.from("products")
    .update({ archived_at: new Date().toISOString(), is_published: false })
    .eq("id", productId).eq("organization_id", organizationId);
  if (error) throw new Error("No se pudo archivar el producto.");
  revalidatePath("/dashboard/products");
  redirect("/dashboard/products");
}

function parseVariant(formData: FormData) {
  const attributesRaw = value(formData, "attributes") || "{}";
  let attributes: Record<string, string>;
  try {
    const parsed: unknown = JSON.parse(attributesRaw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
    attributes = Object.fromEntries(Object.entries(parsed).filter(([key, val]) =>
      key.length <= 40 && typeof val === "string" && val.length <= 100));
  } catch {
    throw new Error("Los atributos deben ser un objeto JSON válido.");
  }
  const name = value(formData, "name").slice(0, 120);
  const priceRaw = value(formData, "priceOverride");
  const stockRaw = value(formData, "stockQuantity");
  const price = priceRaw ? Number(priceRaw) : null;
  const stock = stockRaw ? Number(stockRaw) : null;
  if (!name || (price !== null && (!Number.isFinite(price) || price < 0)) ||
      (stock !== null && (!Number.isInteger(stock) || stock < 0))) {
    throw new Error("Datos de variante inválidos.");
  }
  return { name, sku: value(formData, "sku") || null, attributes,
    price_override: price, stock_quantity: stock };
}

export async function createProductVariant(formData: FormData) {
  const organizationId = value(formData, "organizationId");
  const productId = value(formData, "productId");
  assertUuid(organizationId, "Organización");
  assertUuid(productId, "Producto");
  const { supabase } = await requireUser();
  await requireOrganizationPermission(organizationId, "products.create");
  const { error } = await supabase.from("product_variants").insert({
    organization_id: organizationId, product_id: productId, ...parseVariant(formData),
  });
  if (error) throw new Error(error.code === "23505" ? "Ya existe una variante con ese nombre o SKU." : "No se pudo crear la variante.");
  revalidatePath("/dashboard/products");
  redirect("/dashboard/products");
}

export async function updateProductVariant(formData: FormData) {
  const organizationId = value(formData, "organizationId");
  const variantId = value(formData, "variantId");
  assertUuid(organizationId, "Organización");
  assertUuid(variantId, "Variante");
  const { supabase } = await requireUser();
  await requireOrganizationPermission(organizationId, "products.update");
  const { error } = await supabase.from("product_variants").update(parseVariant(formData))
    .eq("id", variantId).eq("organization_id", organizationId);
  if (error) throw new Error("No se pudo actualizar la variante.");
  revalidatePath("/dashboard/products");
  redirect("/dashboard/products");
}

export async function archiveProductVariant(formData: FormData) {
  const organizationId = value(formData, "organizationId");
  const variantId = value(formData, "variantId");
  assertUuid(organizationId, "Organización");
  assertUuid(variantId, "Variante");
  const { supabase } = await requireUser();
  await requireOrganizationPermission(organizationId, "products.update");
  const { error } = await supabase.from("product_variants").update({ is_active: false })
    .eq("id", variantId).eq("organization_id", organizationId);
  if (error) throw new Error("No se pudo desactivar la variante.");
  revalidatePath("/dashboard/products");
  redirect("/dashboard/products");
}
