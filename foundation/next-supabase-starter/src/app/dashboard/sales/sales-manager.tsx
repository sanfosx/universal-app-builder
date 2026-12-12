"use client";

import { useRouter } from "next/navigation";
import { issueSale, voidSale } from "./actions";

type Organization = { id: string; name: string };
type OrderOption = { id: string; order_number: string; customer_name: string; status: string; total: number; currency: string; created_at: string };
type Sale = {
  id: string; sale_number: string; order_id: string | null; customer_name: string;
  customer_email: string | null; status: string; total: number; currency: string;
  issued_at: string; void_reason: string | null;
  summary: { net_paid: number; balance_due: number; payment_status: string };
  items: Array<{ id: string; product_name: string; variant_name: string | null; quantity: number; line_total: number }>;
  pendingPayments: number;
};
const field = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";
const saleStatus: Record<string,string> = { issued: "Emitida", voided: "Anulada" };
const paymentStatus: Record<string,string> = { unpaid: "Sin cobrar", partial: "Pago parcial", paid: "Pagada", refunded: "Reembolsada" };
const orderStatus: Record<string,string> = { confirmed: "Confirmado", processing: "En preparación", ready: "Listo", completed: "Completado" };

export function SalesManager({ organization, organizations, sales, orders, canIssue, canVoid, blockedOrders, currency, error }: {
  organization: Organization; organizations: Organization[]; sales: Sale[]; orders: OrderOption[];
  canIssue: boolean; canVoid: boolean; blockedOrders: number; currency: string; error?: string;
}) {
  const router = useRouter();
  const money = (value: number, code = currency) => new Intl.NumberFormat("es-AR",{style:"currency",currency:code}).format(value);
  return <main className="mx-auto min-h-screen max-w-6xl px-6 py-10">
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
      <div><a href="/dashboard" className="text-sm font-medium text-blue-700 hover:underline">← Panel</a><h1 className="mt-3 text-3xl font-semibold tracking-tight">Ventas</h1><p className="mt-2 text-slate-600">Registro comercial emitido desde pedidos confirmados.</p></div>
      <a href={`/dashboard/payments?org=${organization.id}`} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">Ir a pagos →</a>
    </header>
    {organizations.length > 1 && <label className="mb-6 grid max-w-sm gap-1 text-sm font-medium">Organización<select value={organization.id} onChange={(e)=>router.push(`/dashboard/sales?org=${e.target.value}`)} className={field}>{organizations.map((org)=><option key={org.id} value={org.id}>{org.name}</option>)}</select></label>}
    {error && <p role="alert" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {canIssue && <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="text-lg font-semibold">Emitir venta desde pedido</h2>
      <p className="mt-1 text-sm text-slate-500">Se conserva una copia de los importes y artículos del pedido. No genera una factura fiscal.</p>
      {blockedOrders>0 && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{blockedOrders} pedido(s) tienen un estado de pago manual previo. Revisá y conciliá esos importes antes de emitir una venta para evitar duplicar cobros.</p>}
      {orders.length===0 ? <p className="mt-4 text-sm text-slate-500">No hay pedidos confirmados pendientes de emitir.</p> :
      <div className="mt-4 grid gap-3">{orders.map((order)=><form key={order.id} action={issueSale} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
        <input type="hidden" name="organizationId" value={organization.id}/><input type="hidden" name="orderId" value={order.id}/>
        <div><p className="font-semibold">{order.order_number} · {order.customer_name}</p><p className="mt-1 text-xs text-slate-500">{orderStatus[order.status] ?? order.status} · {new Date(order.created_at).toLocaleDateString("es-AR")}</p></div>
        <div className="flex items-center gap-3"><span className="font-semibold">{money(order.total,order.currency)}</span><button className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white">Emitir venta</button></div>
      </form>)}</div>}
    </section>}
    <section><div className="mb-4 flex items-end justify-between"><div><h2 className="text-xl font-semibold">Ventas emitidas</h2><p className="mt-1 text-sm text-slate-500">Últimos 100 registros.</p></div><span className="text-sm text-slate-500">{sales.length} ventas</span></div>
      <div className="grid gap-4">{sales.length===0 && <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">Todavía no hay ventas emitidas.</div>}
      {sales.map((sale)=><article key={sale.id} className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{sale.sale_number}</h3><p className="mt-1 text-sm text-slate-600">{sale.customer_name}{sale.customer_email ? ` · ${sale.customer_email}` : ""}</p><p className="mt-1 text-xs text-slate-500">{new Date(sale.issued_at).toLocaleString("es-AR")}{sale.order_id ? " · Desde pedido" : ""}</p></div>
        <div className="text-right"><p className="text-lg font-semibold">{money(sale.total,sale.currency)}</p><p className="text-xs text-slate-500">{saleStatus[sale.status]} · {paymentStatus[sale.summary.payment_status] ?? sale.summary.payment_status}</p></div></div>
        <div className="mt-4 divide-y rounded-lg border border-slate-100">{sale.items.map((item)=><div key={item.id} className="flex justify-between gap-3 px-3 py-2 text-sm"><span>{item.quantity} × {item.product_name}{item.variant_name ? ` · ${item.variant_name}` : ""}</span><span>{money(item.line_total,sale.currency)}</span></div>)}</div>
        <div className="mt-4 grid gap-2 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-2"><p>Cobrado neto: <strong>{money(sale.summary.net_paid,sale.currency)}</strong></p><p>Saldo pendiente: <strong>{money(sale.summary.balance_due,sale.currency)}</strong></p></div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><a href={`/dashboard/payments?org=${organization.id}&sale=${sale.id}`} className="text-sm font-semibold text-blue-700 hover:underline">Ver pagos y movimientos →</a>
          {canVoid && sale.status==="issued" && sale.summary.net_paid===0 && sale.pendingPayments===0 && <form action={voidSale} className="flex flex-wrap items-center gap-2"><input type="hidden" name="organizationId" value={organization.id}/><input type="hidden" name="saleId" value={sale.id}/><input name="reason" required minLength={3} maxLength={1000} placeholder="Motivo de anulación" className={field}/><button className="rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-700">Anular</button></form>}
        </div>
        {sale.status==="voided" && sale.void_reason && <p className="mt-3 text-sm text-red-700">Motivo: {sale.void_reason}</p>}
      </article>)}</div>
    </section>
  </main>;
}
