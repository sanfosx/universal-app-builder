"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOrganizationPermission } from "@/lib/auth/permissions";
import { issueSaleSchema, voidSaleSchema } from "@/lib/sales/schema";
import { createClient } from "@/lib/supabase/server";

function value(formData: FormData, key: string): string {
  const entry = formData.get(key);
  return typeof entry === "string" ? entry.trim() : "";
}

export async function issueSale(formData: FormData) {
  const parsed = issueSaleSchema.safeParse({
    organizationId: value(formData, "organizationId"),
    orderId: value(formData, "orderId"),
  });
  if (!parsed.success) throw new Error("Datos del pedido inválidos.");

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) redirect("/login");
  await requireOrganizationPermission(parsed.data.organizationId, "sales.create");

  const { data: saleId, error } = await supabase.rpc("issue_sale_from_order", {
    p_organization_id: parsed.data.organizationId,
    p_order_id: parsed.data.orderId,
  });
  if (error || !saleId) throw new Error("No se pudo emitir la venta. Verificá que el pedido esté confirmado y no tenga una venta previa.");

  revalidatePath("/dashboard/sales");
  revalidatePath("/dashboard/orders");
  revalidatePath("/dashboard/payments");
  redirect(`/dashboard/sales?org=${parsed.data.organizationId}&created=${saleId}`);
}

export async function voidSale(formData: FormData) {
  const parsed = voidSaleSchema.safeParse({
    organizationId: value(formData, "organizationId"),
    saleId: value(formData, "saleId"),
    reason: value(formData, "reason"),
  });
  if (!parsed.success) throw new Error("Indicá un motivo válido para anular la venta.");

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) redirect("/login");
  await requireOrganizationPermission(parsed.data.organizationId, "sales.update");

  const { error } = await supabase.rpc("void_sale", {
    p_organization_id: parsed.data.organizationId,
    p_sale_id: parsed.data.saleId,
    p_reason: parsed.data.reason,
  });
  if (error) throw new Error("No se pudo anular la venta. Primero cancelá pagos pendientes o registrá los reembolsos correspondientes.");

  revalidatePath("/dashboard/sales");
  revalidatePath("/dashboard/payments");
  redirect(`/dashboard/sales?org=${parsed.data.organizationId}`);
}
