import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { updateOwnCustomerProfile } from "./actions";

export default async function CustomerProfilePage() {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) redirect("/login");
  const { data: customer, error } = await supabase.from("customers")
    .select("id, customer_type, first_name, last_name, company_name, email, phone, address")
    .eq("linked_user_id", auth.user.id).is("archived_at", null).maybeSingle();
  if (error || !customer) return <main className="mx-auto max-w-2xl px-6 py-12"><h1 className="text-2xl font-semibold">Mi perfil</h1><p className="mt-3 text-slate-600">No hay una ficha de cliente vinculada a esta cuenta. Contactá al negocio para asociarla.</p></main>;
  return <main className="mx-auto max-w-2xl px-6 py-12"><a href="/dashboard" className="text-sm text-blue-700 hover:underline">← Panel</a><h1 className="mt-4 text-3xl font-semibold">Mi perfil de cliente</h1><p className="mt-2 text-slate-600">{customer.customer_type === "company" ? customer.company_name : [customer.first_name, customer.last_name].filter(Boolean).join(" ")}</p><a href="/portal/orders" className="mt-3 inline-block text-sm font-medium text-blue-700 hover:underline">Ver mis pedidos →</a><a href="/portal/sales" className="ml-4 inline-block text-sm font-medium text-blue-700 hover:underline">Ver mis compras y pagos →</a><form action={updateOwnCustomerProfile} className="mt-8 grid gap-4 rounded-2xl border border-slate-200 bg-white p-6"><input type="hidden" name="customerId" value={customer.id}/><label className="grid gap-1 text-sm font-medium">Email<input name="email" type="email" defaultValue={customer.email ?? ""} className="rounded-lg border border-slate-300 px-3 py-2"/></label><label className="grid gap-1 text-sm font-medium">Teléfono<input name="phone" defaultValue={customer.phone ?? ""} className="rounded-lg border border-slate-300 px-3 py-2"/></label><label className="grid gap-1 text-sm font-medium">Dirección<input name="address" defaultValue={customer.address ?? ""} className="rounded-lg border border-slate-300 px-3 py-2"/></label><button className="rounded-lg bg-blue-700 px-4 py-2.5 font-semibold text-white">Guardar mis datos</button></form></main>;
}
