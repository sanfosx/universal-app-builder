"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createOrder, transitionOrder, updateOrderPaymentStatus } from "./actions";

type Organization = { id: string; name: string };
type Customer = { id: string; name: string; email: string };
type Product = { id: string; name: string; sku: string | null; price: number; tax_rate: number; discount_rate: number };
type Variant = { id: string; product_id: string; name: string; sku: string | null; price_override: number | null; stock_quantity: number | null };
type OrderItem = { id: string; order_id: string; product_name: string; variant_name: string | null; sku: string | null; quantity: number; unit_price: number; line_total: number };
type Order = {
  id: string; order_number: string; customer_name: string; customer_email: string | null;
  status: string; payment_status: string; fulfillment_type: string; total: number; currency: string;
  created_at: string; notes: string | null; items: OrderItem[]; hasSale: boolean;
};

const field = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";
const statusLabels: Record<string, string> = {
  pending: "Pendiente", confirmed: "Confirmado", processing: "En preparación",
  ready: "Listo", completed: "Completado", cancelled: "Cancelado",
};
const paymentLabels: Record<string, string> = {
  unpaid: "Sin pagar", partial: "Parcial", paid: "Pagado", refunded: "Reembolsado",
};
const nextStatuses: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["ready", "completed"],
  ready: ["completed"],
};

export function OrdersManager({ organization, organizations, orders, customers, products, variants, canCreate, canUpdate, canReadSales, status, currency, error }: {
  organization: Organization; organizations: Organization[]; orders: Order[]; customers: Customer[];
  products: Product[]; variants: Variant[]; canCreate: boolean; canUpdate: boolean;
  status: string; currency: string; canReadSales: boolean; error?: string;
}) {
  const router = useRouter();
  const [customerId, setCustomerId] = useState("");
  const [productChoice, setProductChoice] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [lines, setLines] = useState<Array<{ product_id: string; variant_id: string | null; quantity: number; label: string; unitPrice: number }>>([]);
  const money = useMemo(() => new Intl.NumberFormat("es-AR", { style: "currency", currency }), [currency]);

  function changeOrg(id: string) {
    const params = new URLSearchParams();
    params.set("org", id);
    if (status) params.set("status", status);
    router.push(`/dashboard/orders?${params.toString()}`);
  }

  function addLine() {
    const [productId, variantId = ""] = productChoice.split("::");
    const product = products.find((item) => item.id === productId);
    if (!product) return;
    const variant = variantId ? variants.find((item) => item.id === variantId) : undefined;
    const count = Number(quantity);
    if (!Number.isInteger(count) || count < 1 || count > 100000) return;
    const unitPrice = variant?.price_override ?? product.price;
    const label = variant ? `${product.name} · ${variant.name}` : product.name;
    setLines((current) => [...current, { product_id: productId, variant_id: variant?.id ?? null, quantity: count, label, unitPrice }]);
    setProductChoice("");
    setQuantity("1");
  }

  const total = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);

  return <main className="mx-auto min-h-screen max-w-6xl px-6 py-10">
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
      <div><a href="/dashboard" className="text-sm font-medium text-blue-700 hover:underline">← Panel</a><h1 className="mt-3 text-3xl font-semibold tracking-tight">Pedidos</h1><p className="mt-2 text-slate-600">Creación, preparación, seguimiento y control de stock.</p></div>
      <p className="text-sm text-slate-500">{orders.length} pedidos</p>
    </header>

    {organizations.length > 1 && <label className="mb-6 grid max-w-sm gap-1 text-sm font-medium">Organización<select value={organization.id} onChange={(event) => changeOrg(event.target.value)} className={field}>{organizations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
    {error && <p role="alert" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

    {canCreate && <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="text-lg font-semibold">Crear pedido</h2>
      {customers.length === 0 || products.length === 0
        ? <p className="mt-3 text-sm text-slate-600">Necesitás al menos un cliente activo y un producto activo para crear pedidos.</p>
        : <form action={createOrder} className="mt-5 grid gap-4">
          <input type="hidden" name="organizationId" value={organization.id}/>
          <input type="hidden" name="itemsJson" value={JSON.stringify(lines.map(({ product_id, variant_id, quantity: count }) => ({ product_id, variant_id, quantity: count })))}/>
          <label className="grid gap-1 text-sm font-medium">Cliente<select required name="customerId" value={customerId} onChange={(event) => setCustomerId(event.target.value)} className={field}><option value="">Seleccionar cliente</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}{customer.email ? ` · ${customer.email}` : ""}</option>)}</select></label>
          <div className="grid gap-3 md:grid-cols-[1fr_120px_auto]">
            <label className="grid gap-1 text-sm font-medium">Producto / variante<select value={productChoice} onChange={(event) => setProductChoice(event.target.value)} className={field}><option value="">Seleccionar artículo</option>{products.map((product) => <optgroup key={product.id} label={product.name}><option value={`${product.id}::`}>{product.name} — {money.format(product.price)}</option>{variants.filter((variant) => variant.product_id === product.id).map((variant) => <option key={variant.id} value={`${product.id}::${variant.id}`}>{variant.name} — {money.format(variant.price_override ?? product.price)}</option>)}</optgroup>)}</select></label>
            <label className="grid gap-1 text-sm font-medium">Cantidad<input type="number" min="1" max="100000" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} className={field}/></label>
            <button type="button" onClick={addLine} disabled={!productChoice} className="self-end rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-40">Agregar</button>
          </div>
          {lines.length > 0 && <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr><th className="p-3">Artículo</th><th className="p-3">Cantidad</th><th className="p-3">Precio</th><th className="p-3">Subtotal</th><th className="p-3"></th></tr></thead><tbody>{lines.map((line, index) => <tr key={`${line.product_id}-${line.variant_id}-${index}`} className="border-t"><td className="p-3">{line.label}</td><td className="p-3">{line.quantity}</td><td className="p-3">{money.format(line.unitPrice)}</td><td className="p-3">{money.format(line.unitPrice * line.quantity)}</td><td className="p-3"><button type="button" onClick={() => setLines((current) => current.filter((_, i) => i !== index))} className="text-red-700 underline">Quitar</button></td></tr>)}</tbody></table><div className="border-t bg-slate-50 p-3 text-right font-semibold">Subtotal estimado: {money.format(total)} <span className="block text-xs font-normal text-slate-500">Impuestos y descuentos se calculan en el servidor.</span></div></div>}
          <div className="grid gap-4 md:grid-cols-2">
            <label className="grid gap-1 text-sm font-medium">Entrega<select name="fulfillmentType" className={field} defaultValue="pickup"><option value="pickup">Retiro</option><option value="delivery">Envío / entrega</option><option value="digital">Digital</option><option value="none">No aplica</option></select></label>
            <label className="grid gap-1 text-sm font-medium">Dirección de entrega<input name="shippingAddress" maxLength={1000} placeholder="Completar si corresponde" className={field}/></label>
          </div>
          <label className="grid gap-1 text-sm font-medium">Notas<textarea name="notes" rows={2} maxLength={2000} className={field}/></label>
          <button disabled={!customerId || lines.length === 0} className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-40">Crear pedido</button>
        </form>}
    </section>}

    <section className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div><h2 className="text-xl font-semibold">Listado de pedidos</h2><p className="mt-1 text-sm text-slate-500">Se muestran los últimos 100 pedidos.</p></div>
      <label className="grid gap-1 text-sm font-medium">Estado<select value={status} onChange={(event) => { const params = new URLSearchParams({ org: organization.id }); if (event.target.value) params.set("status", event.target.value); router.push(`/dashboard/orders?${params.toString()}`); }} className={field}><option value="">Todos</option>{Object.entries(statusLabels).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label>
    </section>

    <div className="grid gap-4">
      {orders.length === 0 && <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">Todavía no hay pedidos para este filtro.</div>}
      {orders.map((order) => <article key={order.id} className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="font-semibold">{order.order_number}</p><p className="mt-1 text-sm text-slate-600">{order.customer_name}{order.customer_email ? ` · ${order.customer_email}` : ""}</p><p className="mt-1 text-xs text-slate-500">{new Date(order.created_at).toLocaleString("es-AR")} · {order.fulfillment_type}</p></div>
          <div className="text-right"><p className="text-lg font-semibold">{money.format(order.total)}</p><p className="text-xs text-slate-500">{statusLabels[order.status] ?? order.status} · {paymentLabels[order.payment_status] ?? order.payment_status}</p></div>
        </div>
        <div className="mt-4 divide-y rounded-lg border border-slate-100">{order.items.map((item) => <div key={item.id} className="flex flex-wrap justify-between gap-2 px-3 py-2 text-sm"><span>{item.quantity} × {item.product_name}{item.variant_name ? ` · ${item.variant_name}` : ""}</span><span>{money.format(item.line_total)}</span></div>)}</div>
        {order.notes && <p className="mt-3 text-sm text-slate-600">Nota: {order.notes}</p>}
        {canUpdate && <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4">
          {(nextStatuses[order.status] ?? []).length > 0 && <form action={transitionOrder} className="flex flex-wrap items-end gap-2"><input type="hidden" name="organizationId" value={organization.id}/><input type="hidden" name="orderId" value={order.id}/><label className="grid gap-1 text-xs text-slate-500">Cambiar estado<select name="status" className={field}>{(nextStatuses[order.status] ?? []).map((next) => <option key={next} value={next}>{statusLabels[next]}</option>)}</select></label><button className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium">Actualizar</button></form>}
          {order.hasSale ? <a href={`/dashboard/payments?org=${organization.id}`} className="text-sm font-semibold text-blue-700 hover:underline">Administrar pagos en el libro de pagos →</a> : canReadSales && <form action={updateOrderPaymentStatus} className="flex flex-wrap items-end gap-2"><input type="hidden" name="organizationId" value={organization.id}/><input type="hidden" name="orderId" value={order.id}/><label className="grid gap-1 text-xs text-slate-500">Estado de pago<select name="paymentStatus" defaultValue={order.payment_status} className={field}>{Object.entries(paymentLabels).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label><button className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium">Guardar pago</button></form>}
        </div>}
      </article>)}
    </div>
  </main>;
}
