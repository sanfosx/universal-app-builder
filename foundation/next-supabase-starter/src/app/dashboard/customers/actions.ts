"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { customerInputSchema, updateCustomerSchema } from "@/lib/customers/schema";
import { requireOrganizationPermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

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

export async function createCustomer(formData: FormData) {
  const parsed = customerInputSchema.safeParse({
    organizationId: value(formData, "organizationId"),
    customerType: value(formData, "customerType"),
    firstName: value(formData, "firstName"),
    lastName: value(formData, "lastName"),
    companyName: value(formData, "companyName"),
    email: value(formData, "email"),
    phone: value(formData, "phone"),
    taxId: value(formData, "taxId"),
    address: value(formData, "address"),
    notes: value(formData, "notes"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Datos de cliente inválidos.");
  }

  const { supabase, user } = await requireUser();
  const input = parsed.data;
  await requireOrganizationPermission(input.organizationId, "customers.create");

  const { error } = await supabase.from("customers").insert({
    organization_id: input.organizationId,
    customer_type: input.customerType,
    first_name: input.firstName || null,
    last_name: input.lastName || null,
    company_name: input.companyName || null,
    email: input.email || null,
    phone: input.phone || null,
    tax_id: input.taxId || null,
    address: input.address || null,
    notes: input.notes || null,
    created_by: user.id,
  });

  if (error) throw new Error("No se pudo crear el cliente.");
  revalidatePath("/dashboard/customers");
  redirect("/dashboard/customers");
}

export async function updateCustomer(formData: FormData) {
  const parsed = updateCustomerSchema.safeParse({
    organizationId: value(formData, "organizationId"),
    customerId: value(formData, "customerId"),
    firstName: value(formData, "firstName"),
    lastName: value(formData, "lastName"),
    companyName: value(formData, "companyName"),
    email: value(formData, "email"),
    phone: value(formData, "phone"),
    status: value(formData, "status"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Datos de cliente inválidos.");
  }

  const { supabase } = await requireUser();
  const input = parsed.data;
  await requireOrganizationPermission(input.organizationId, "customers.update");

  const { error } = await supabase
    .from("customers")
    .update({
      first_name: input.firstName || null,
      last_name: input.lastName || null,
      company_name: input.companyName || null,
      email: input.email || null,
      phone: input.phone || null,
      status: input.status,
    })
    .eq("id", input.customerId)
    .eq("organization_id", input.organizationId);

  if (error) throw new Error("No se pudo actualizar el cliente.");
  revalidatePath("/dashboard/customers");
  redirect("/dashboard/customers");
}

export async function archiveCustomer(formData: FormData) {
  const organizationId = value(formData, "organizationId");
  const customerId = value(formData, "customerId");

  if (!/^[0-9a-f-]{36}$/i.test(organizationId) || !/^[0-9a-f-]{36}$/i.test(customerId)) {
    throw new Error("Identificadores inválidos.");
  }

  const { supabase } = await requireUser();
  await requireOrganizationPermission(organizationId, "customers.update");

  const { error } = await supabase
    .from("customers")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", customerId)
    .eq("organization_id", organizationId);

  if (error) throw new Error("No se pudo archivar el cliente.");
  revalidatePath("/dashboard/customers");
  redirect("/dashboard/customers");
}
