"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOrganizationPermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { serviceInputSchema, updateServiceSchema } from "@/lib/services/schema";

function value(formData: FormData, key: string): string {
  const entry = formData.get(key);
  return typeof entry === "string" ? entry.trim() : "";
}
function assertUuid(input: string, label: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input)) throw new Error(`${label} inválido.`);
}
function slugify(input: string) {
  return input.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
async function requireUser() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/login");
  return { supabase, user: data.user };
}
function parseService(formData: FormData) {
  const result = serviceInputSchema.safeParse({
    organizationId: value(formData,"organizationId"), name: value(formData,"name"),
    categoryId: value(formData,"categoryId"), description: value(formData,"description"),
    durationMinutes: value(formData,"durationMinutes"), price: value(formData,"price"),
    cost: value(formData,"cost"), taxRate: value(formData,"taxRate"),
    discountRate: value(formData,"discountRate"), imageUrl: value(formData,"imageUrl"),
    status: value(formData,"status"), isPublished: value(formData,"isPublished"),
    isFeatured: value(formData,"isFeatured"), requiresBooking: value(formData,"requiresBooking"),
    bufferBeforeMinutes: value(formData,"bufferBeforeMinutes"),
    bufferAfterMinutes: value(formData,"bufferAfterMinutes"), capacity: value(formData,"capacity"),
  });
  if (!result.success) throw new Error(result.error.issues[0]?.message ?? "Datos del servicio inválidos.");
  return result.data;
}
function toRecord(input: ReturnType<typeof serviceInputSchema.parse>) {
  return {
    organization_id: input.organizationId, category_id: input.categoryId || null,
    name: input.name, slug: `${slugify(input.name) || "servicio"}-${crypto.randomUUID().slice(0,6)}`,
    description: input.description || null, duration_minutes: input.durationMinutes,
    price: input.price, cost: input.cost === "" ? null : input.cost,
    tax_rate: input.taxRate, discount_rate: input.discountRate, image_url: input.imageUrl || null,
    status: input.status, is_published: input.isPublished === "true",
    is_featured: input.isFeatured === "true", requires_booking: input.requiresBooking === "true",
    buffer_before_minutes: input.bufferBeforeMinutes, buffer_after_minutes: input.bufferAfterMinutes,
    capacity: input.capacity,
  };
}

export async function createServiceCategory(formData: FormData) {
  const organizationId=value(formData,"organizationId"), name=value(formData,"name").slice(0,80);
  assertUuid(organizationId,"Organización"); if(!name) throw new Error("Nombre obligatorio.");
  const {supabase,user}=await requireUser(); await requireOrganizationPermission(organizationId,"services.create");
  const {error}=await supabase.from("service_categories").insert({organization_id:organizationId,name,slug:slugify(name),created_by:user.id});
  if(error) throw new Error(error.code==="23505"?"Ya existe esa categoría.":"No se pudo crear la categoría.");
  revalidatePath("/dashboard/services"); redirect("/dashboard/services");
}
export async function updateServiceCategory(formData: FormData) {
  const organizationId=value(formData,"organizationId"), categoryId=value(formData,"categoryId"), name=value(formData,"name").slice(0,80);
  assertUuid(organizationId,"Organización"); assertUuid(categoryId,"Categoría"); if(!name) throw new Error("Nombre obligatorio.");
  const {supabase}=await requireUser(); await requireOrganizationPermission(organizationId,"services.update");
  const {error}=await supabase.from("service_categories").update({name,slug:slugify(name)}).eq("id",categoryId).eq("organization_id",organizationId);
  if(error) throw new Error(error.code==="23505"?"Ya existe otra categoría con ese nombre.":"No se pudo actualizar la categoría.");
  revalidatePath("/dashboard/services"); redirect("/dashboard/services");
}
export async function archiveServiceCategory(formData: FormData) {
  const organizationId=value(formData,"organizationId"), categoryId=value(formData,"categoryId");
  assertUuid(organizationId,"Organización"); assertUuid(categoryId,"Categoría");
  const {supabase}=await requireUser(); await requireOrganizationPermission(organizationId,"services.update");
  const {error}=await supabase.from("service_categories").update({is_active:false}).eq("id",categoryId).eq("organization_id",organizationId);
  if(error) throw new Error("No se pudo desactivar la categoría.");
  revalidatePath("/dashboard/services"); redirect("/dashboard/services");
}
export async function createService(formData: FormData) {
  const input=parseService(formData); const {supabase,user}=await requireUser();
  await requireOrganizationPermission(input.organizationId,"services.create");
  const {error}=await supabase.from("services").insert({...toRecord(input),created_by:user.id});
  if(error) throw new Error(error.code==="23505"?"Ya existe un servicio con esos datos.":"No se pudo crear el servicio.");
  revalidatePath("/dashboard/services"); redirect("/dashboard/services");
}
export async function updateService(formData: FormData) {
  const input=updateServiceSchema.parse({...Object.fromEntries(formData),organizationId:value(formData,"organizationId"),serviceId:value(formData,"serviceId")});
  const {supabase}=await requireUser(); await requireOrganizationPermission(input.organizationId,"services.update");
  const {serviceId,...data}=input;
  const {error}=await supabase.from("services").update(toRecord(data)).eq("id",serviceId).eq("organization_id",input.organizationId);
  if(error) throw new Error(error.code==="23505"?"Ya existe un servicio con esos datos.":"No se pudo actualizar el servicio.");
  revalidatePath("/dashboard/services"); redirect("/dashboard/services");
}
export async function archiveService(formData: FormData) {
  const organizationId=value(formData,"organizationId"), serviceId=value(formData,"serviceId");
  assertUuid(organizationId,"Organización"); assertUuid(serviceId,"Servicio");
  const {supabase}=await requireUser(); await requireOrganizationPermission(organizationId,"services.update");
  const {error}=await supabase.from("services").update({archived_at:new Date().toISOString(),is_published:false})
    .eq("id",serviceId).eq("organization_id",organizationId);
  if(error) throw new Error("No se pudo archivar el servicio.");
  revalidatePath("/dashboard/services"); redirect("/dashboard/services");
}
