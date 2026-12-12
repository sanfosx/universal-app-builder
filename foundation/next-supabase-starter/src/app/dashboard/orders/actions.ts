"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { businessConfig } from "@/config/business";
import { requireOrganizationPermission } from "@/lib/auth/permissions";
import { createOrderInputSchema, paymentStatusSchema, transitionOrderSchema } from "@/lib/orders/schema";
import { createClient } from "@/lib/supabase/server";

function value(formData: FormData, key: string): string {
  const entry = formData.get(key);
  return typeof entry === "string" ? entry.trim() : "";
}

async function requireUser() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/login");
  return { supabase, user: data.user };
}

export async function createOrder(formData: FormData) {
  let items: unknown;
  try {
    items = JSON.parse(value(formData, "itemsJson"));
  } catch {
    throw new Error("Los artículos del pedido no son válidos.");
  }

  const parsed = createOrderInputSchema.safeParse({
    organizationId: value(formData, "organizationId"),
    customerId: value(formData, "customerId"),
    items,
    fulfillmentType: value(formData, "fulfillmentType"),
    shippingAddress: value(formData, "shippingAddress"),
    notes: value(formData, "notes"),
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Datos del pedido inválidos.");
  }

  const { supabase } = await requireUser();
  const input = parsed.data;
  await requireOrganizationPermission(input.organizationId, "orders.create");

  const { data: orderId, error } = await supabase.rpc("create_order", {
    p_organization_id: input.organizationId,
    p_customer_id: input.customerId,
    p_items: input.items.map((item) => ({
      product_id: item.product_id,
      variant_id: item.variant_id,
      quantity: item.quantity,
    })),
    p_fulfillment_type: input.fulfillmentType,
    p_shipping_address: input.shippingAddress ? { address: input.shippingAddress } : {},
    p_notes: input.notes || null,
    p_currency: businessConfig.locale.currency,
  });

  if (error || !orderId) {
    throw new Error(error?.message.includes("stock") ? "No hay stock suficiente para confirmar el pedido." : "No se pudo crear el pedido. Verificá el cliente y los productos.");
  }

  revalidatePath("/dashboard/orders");
  revalidatePath("/portal/orders");
  redirect(`/dashboard/orders?org=${input.organizationId}&created=${orderId}`);
}

export async function transitionOrder(formData: FormData) {
  const parsed = transitionOrderSchema.safeParse({
    organizationId: value(formData, "organizationId"),
    orderId: value(formData, "orderId"),
    status: value(formData, "status"),
    note: value(formData, "note"),
  });
  if (!parsed.success) throw new Error("Datos de actualización inválidos.");

  const { supabase } = await requireUser();
  const input = parsed.data;
  await requireOrganizationPermission(input.organizationId, "orders.update");
  const { error } = await supabase.rpc("transition_order", {
    p_order_id: input.orderId,
    p_organization_id: input.organizationId,
    p_new_status: input.status,
    p_note: input.note || null,
  });
  if (error) throw new Error(error.message.includes("Insufficient stock")
    ? "Stock insuficiente. No se confirmó el pedido."
    : "No se pudo cambiar el estado del pedido.");

  revalidatePath("/dashboard/orders");
  revalidatePath("/portal/orders");
  revalidatePath("/dashboard/sales");
  redirect(`/dashboard/orders?org=${input.organizationId}`);
}

export async function updateOrderPaymentStatus(formData: FormData) {
  const parsed = paymentStatusSchema.safeParse({
    organizationId: value(formData, "organizationId"),
    orderId: value(formData, "orderId"),
    paymentStatus: value(formData, "paymentStatus"),
    note: value(formData, "note"),
  });
  if (!parsed.success) throw new Error("Datos de pago inválidos.");

  const { supabase } = await requireUser();
  const input = parsed.data;
  await requireOrganizationPermission(input.organizationId, "orders.update");
  const { error } = await supabase.rpc("update_order_payment_status", {
    p_order_id: input.orderId,
    p_organization_id: input.organizationId,
    p_payment_status: input.paymentStatus,
    p_note: input.note || null,
  });
  if (error) throw new Error("No se pudo actualizar el estado de pago.");

  revalidatePath("/dashboard/orders");
  revalidatePath("/portal/orders");
  revalidatePath("/dashboard/sales");
  redirect(`/dashboard/orders?org=${input.organizationId}`);
}
