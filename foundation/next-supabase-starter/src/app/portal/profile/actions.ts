"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const contactSchema = z.object({
  customerId: z.string().uuid(),
  email: z.union([z.string().trim().email().max(254), z.literal("")]),
  phone: z.string().trim().max(40),
  address: z.string().trim().max(300),
});

export async function updateOwnCustomerProfile(formData: FormData) {
  const parsed = contactSchema.safeParse({
    customerId: formData.get("customerId"), email: formData.get("email"),
    phone: formData.get("phone"), address: formData.get("address"),
  });
  if (!parsed.success) throw new Error("Revisá los datos de contacto.");
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) redirect("/login");
  const { error } = await supabase.from("customers").update({
    email: parsed.data.email || null, phone: parsed.data.phone || null, address: parsed.data.address || null,
  }).eq("id", parsed.data.customerId).eq("linked_user_id", auth.user.id);
  if (error) throw new Error("No se pudo actualizar tu ficha.");
  revalidatePath("/portal/profile");
  redirect("/portal/profile");
}
