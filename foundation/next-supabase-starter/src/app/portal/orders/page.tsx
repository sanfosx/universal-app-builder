import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type PortalOrder = {
  id: string; order_number: string; customer_name: string; status: string;
  payment_status: string; fulfillment_type: string; total: number; currency: string; created_at: string;
};

const statusLabels: Record<string, string> = {
  pending: "Pendiente", confirmed: "Confirmado", processing: "En preparación",
  ready: "Listo", completed: "Completado", cancelled: "Cancelado",
};
const paymentLabels: Record<string, string> = {
  unpaid: "Sin pagar", partial: "Pago parcial", paid: "Pagado", refunded: "Reembolsado",
};

export default async function PortalOrdersPage() {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) redirect("/login");

  const { data: orders, error } = await supabase.from("orders")
    .select("id,order_number,customer_name,status,payment_status,fulfillment_type,total,currency,created_at")
    .eq("customer_user_id", auth.user.id)
    .order("created_at", { ascending: false }).limit(100);
  const rows = (orders ?? []) as PortalOrder[];
  const ids = rows.map((order) => order.id);
  const { data: items } = ids.length
    ? await supabase.from("order_items")
      .select("id,order_id,product_name,variant_name,quantity,line_total")
      .in("order_id", ids)
    : { data: [] };
  type PortalOrderItem = { id: string; order_id: string; product_name: string; variant_name: string | null; quantity: number; line_total: number };
  const itemsByOrder = new Map<string, PortalOrderItem[]>();
  for (const item of items ?? []) {
    const current = itemsByOrder.get(item.order_id) ?? [];
    current.push(item);
    itemsByOrder.set(item.order_id, current);
  }

  return <main className="mx-auto min-h-screen max-w-4xl px-6 py-12">
    <a href="/portal/profile" className="text-sm font-medium text-blue-700 hover:underline">← Mi perfil</a>
    <h1 className="mt-4 text-3xl font-semibold tracking-tight">Mis pedidos</h1>
    <p className="mt-2 text-slate-600">Consultá el estado y el detalle de tus pedidos.</p>
    {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">No se pudieron cargar tus pedidos.</p>}
    <div className="mt-8 grid gap-4">
      {rows.length === 0 && <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">No hay pedidos vinculados a esta cuenta.</div>}
      {rows.map((order) => <article key={order.id} className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap justify-between gap-3"><div><h2 className="font-semibold">{order.order_number}</h2><p className="mt-1 text-sm text-slate-500">{new Date(order.created_at).toLocaleDateString("es-AR")} · {order.fulfillment_type}</p></div><div className="text-right"><p className="font-semibold">{new Intl.NumberFormat("es-AR",{style:"currency",currency:order.currency}).format(order.total)}</p><p className="text-xs text-slate-500">{statusLabels[order.status] ?? order.status} · {paymentLabels[order.payment_status] ?? order.payment_status}</p></div></div>
        <div className="mt-4 divide-y rounded-lg border border-slate-100">{(itemsByOrder.get(order.id) ?? []).map((item) => <div key={item.id} className="flex justify-between gap-3 px-3 py-2 text-sm"><span>{item.quantity} × {item.product_name}{item.variant_name ? ` · ${item.variant_name}` : ""}</span><span>{new Intl.NumberFormat("es-AR",{style:"currency",currency:order.currency}).format(item.line_total)}</span></div>)}</div>
      </article>)}
    </div>
  </main>;
}
