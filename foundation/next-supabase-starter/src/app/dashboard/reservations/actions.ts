"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { businessConfig } from "@/config/business";
import { requireOrganizationPermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { availabilityExceptionSchema, availabilityRuleSchema, publicReservationSchema, resourceSchema } from "@/lib/reservations/schema";

function value(formData: FormData, key: string) {
  const raw = formData.get(key);
  return typeof raw === "string" ? raw.trim() : "";
}
function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
async function requireUser() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/login");
  return { supabase, user: data.user };
}

export async function createPublicReservation(formData: FormData) {
  const input = publicReservationSchema.parse({
    organizationSlug:value(formData,"organizationSlug"), serviceId:value(formData,"serviceId"),
    resourceId:value(formData,"resourceId"), localStart:value(formData,"localStart"),
    guestName:value(formData,"guestName"), guestEmail:value(formData,"guestEmail"),
    guestPhone:value(formData,"guestPhone"),
  });
  const token = randomBytes(32).toString("base64url");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_public_reservation", {
    p_organization_slug:input.organizationSlug, p_service_id:input.serviceId,
    p_resource_id:input.resourceId || null, p_local_start:input.localStart.replace("T"," "),
    p_timezone:businessConfig.locale.timezone, p_guest_name:input.guestName,
    p_guest_email:input.guestEmail, p_guest_phone:input.guestPhone,
    p_token_hash:hashToken(token), p_currency:businessConfig.locale.currency,
  });
  if (error) throw new Error(error.message.includes("horario") ? error.message : "No se pudo crear la reserva. Revisá los datos y el horario.");
  redirect(`/booking/manage?token=${encodeURIComponent(token)}&created=1`);
}

export async function managePublicReservation(formData: FormData) {
  const token = value(formData,"token");
  const action = value(formData,"action");
  if (token.length < 32 || token.length > 128) throw new Error("Enlace inválido.");
  const localStart = value(formData,"localStart");
  const supabase = await createClient();
  const { error } = await supabase.rpc("manage_public_reservation", {
    p_token_hash:hashToken(token), p_action:action,
    p_local_start:localStart ? localStart.replace("T"," ") : null,
    p_timezone:businessConfig.locale.timezone,
  });
  if (error) throw new Error(error.message.includes("horario") ? error.message : "No se pudo modificar la reserva. El enlace puede haber vencido.");
  revalidatePath("/booking/manage");
  redirect(`/booking/manage?token=${encodeURIComponent(token)}&updated=1`);
}

export async function createBookingResource(formData: FormData) {
  const input = resourceSchema.parse({
    organizationId:value(formData,"organizationId"), name:value(formData,"name"),
    resourceType:value(formData,"resourceType"), capacity:value(formData,"capacity"),
    isPublic:value(formData,"isPublic"),
  });
  const {supabase,user}=await requireUser();
  await requireOrganizationPermission(input.organizationId,"availability.manage");
  const {error}=await supabase.from("booking_resources").insert({
    organization_id:input.organizationId,name:input.name,resource_type:input.resourceType,
    capacity:input.capacity,is_public:input.isPublic==="true",created_by:user.id,
  });
  if(error) throw new Error("No se pudo crear el recurso.");
  revalidatePath("/dashboard/reservations"); redirect("/dashboard/reservations");
}

export async function createAvailabilityRule(formData: FormData) {
  const input = availabilityRuleSchema.parse({
    organizationId:value(formData,"organizationId"), resourceId:value(formData,"resourceId"),
    weekday:value(formData,"weekday"), startsAt:value(formData,"startsAt"),
    endsAt:value(formData,"endsAt"), timezone:value(formData,"timezone"),
    slotIntervalMinutes:value(formData,"slotIntervalMinutes"),
  });
  const {supabase,user}=await requireUser();
  await requireOrganizationPermission(input.organizationId,"availability.manage");
  const {error}=await supabase.from("booking_availability_rules").insert({
    organization_id:input.organizationId,resource_id:input.resourceId||null,weekday:input.weekday,
    starts_at:input.startsAt,ends_at:input.endsAt,timezone:input.timezone,
    slot_interval_minutes:input.slotIntervalMinutes,created_by:user.id,
  });
  if(error) throw new Error("No se pudo guardar el horario. Revisá si ya existe una regla equivalente.");
  revalidatePath("/dashboard/reservations"); redirect("/dashboard/reservations");
}

export async function createAvailabilityException(formData: FormData) {
  const input = availabilityExceptionSchema.parse({
    organizationId:value(formData,"organizationId"),resourceId:value(formData,"resourceId"),
    exceptionDate:value(formData,"exceptionDate"),startsAt:value(formData,"startsAt"),
    endsAt:value(formData,"endsAt"),isAvailable:value(formData,"isAvailable"),
    reason:value(formData,"reason"),
  });
  const {supabase,user}=await requireUser();
  await requireOrganizationPermission(input.organizationId,"availability.manage");
  const {error}=await supabase.from("booking_availability_exceptions").insert({
    organization_id:input.organizationId,resource_id:input.resourceId||null,
    exception_date:input.exceptionDate,starts_at:input.startsAt,ends_at:input.endsAt,
    is_available:input.isAvailable==="true",reason:input.reason||null,created_by:user.id,
  });
  if(error) throw new Error("No se pudo guardar la excepción.");
  revalidatePath("/dashboard/reservations"); redirect("/dashboard/reservations");
}

export async function updateReservationStatus(formData: FormData) {
  const organizationId=value(formData,"organizationId"), reservationId=value(formData,"reservationId");
  const status=value(formData,"status");
  if(!/^[0-9a-f-]{36}$/i.test(organizationId)||!/^[0-9a-f-]{36}$/i.test(reservationId)) throw new Error("Reserva inválida.");
  if(!["confirmed","cancelled","completed","no_show"].includes(status)) throw new Error("Estado inválido.");
  const {supabase}=await requireUser();
  await requireOrganizationPermission(organizationId,"reservations.update");
  const {error}=await supabase.from("reservations").update({
    status,hold_expires_at:status==="confirmed"?null:undefined,
  }).eq("id",reservationId).eq("organization_id",organizationId);
  if(error) throw new Error("No se pudo actualizar la reserva.");
  revalidatePath("/dashboard/reservations"); redirect("/dashboard/reservations");
}
