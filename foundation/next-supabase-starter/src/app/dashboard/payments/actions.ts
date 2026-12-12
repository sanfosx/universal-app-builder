"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOrganizationPermission } from "@/lib/auth/permissions";
import { recordPaymentSchema, transitionPaymentSchema } from "@/lib/payments/schema";
import { createClient } from "@/lib/supabase/server";

function value(formData: FormData, key: string): string {
  const entry = formData.get(key);
  return typeof entry === "string" ? entry.trim() : "";
}

export async function recordPayment(formData: FormData) {
  const parsed = recordPaymentSchema.safeParse({
    organizationId: value(formData, "organizationId"),
    saleId: value(formData, "saleId"),
    direction: value(formData, "direction"),
    method: value(formData, "method"),
    amount: value(formData, "amount"),
    status: value(formData, "status"),
    note: value(formData, "note"),
    providerReference: value(formData, "providerReference"),
    idempotencyKey: value(formData, "idempotencyKey"),
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Datos de pago inválidos.");

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) redirect("/login");
  await requireOrganizationPermission(parsed.data.organizationId, "payments.create");

  const input = parsed.data;
  const { error } = await supabase.rpc("record_payment", {
    p_organization_id: input.organizationId,
    p_sale_id: input.saleId,
    p_direction: input.direction,
    p_method: input.method,
    p_amount: input.amount,
    p_status: input.status,
    p_note: input.note || null,
    p_provider_reference: input.providerReference || null,
    p_idempotency_key: input.idempotencyKey,
  });
  if (error) throw new Error(error.message.includes("outstanding balance")
    ? "El importe supera el saldo pendiente."
    : error.message.includes("collected balance")
      ? "El reembolso supera el importe cobrado."
      : "No se pudo registrar el movimiento. Revisá el saldo y los datos.");

  revalidatePath("/dashboard/payments");
  revalidatePath("/dashboard/sales");
  revalidatePath("/dashboard/orders");
  revalidatePath("/portal/orders");
  revalidatePath("/portal/sales");
  redirect(`/dashboard/payments?org=${input.organizationId}`);
}

export async function transitionPayment(formData: FormData) {
  const parsed = transitionPaymentSchema.safeParse({
    organizationId: value(formData, "organizationId"),
    paymentId: value(formData, "paymentId"),
    status: value(formData, "status"),
    note: value(formData, "note"),
  });
  if (!parsed.success) throw new Error("Datos de actualización inválidos.");

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) redirect("/login");
  await requireOrganizationPermission(parsed.data.organizationId, "payments.update");

  const { error } = await supabase.rpc("transition_payment_transaction", {
    p_organization_id: parsed.data.organizationId,
    p_payment_id: parsed.data.paymentId,
    p_new_status: parsed.data.status,
    p_note: parsed.data.note || null,
  });
  if (error) throw new Error(error.message.includes("outstanding balance")
    ? "El importe supera el saldo pendiente actual."
    : error.message.includes("collected balance")
      ? "El reembolso supera el importe cobrado."
      : "No se pudo actualizar el movimiento.");

  revalidatePath("/dashboard/payments");
  revalidatePath("/dashboard/sales");
  revalidatePath("/dashboard/orders");
  revalidatePath("/portal/orders");
  revalidatePath("/portal/sales");
  redirect(`/dashboard/payments?org=${parsed.data.organizationId}`);
}
