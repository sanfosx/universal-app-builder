"use client";

import { useRouter } from "next/navigation";
import { recordPayment, transitionPayment } from "./actions";

type Organization = { id: string; name: string };
type Sale = { id: string; sale_number: string; customer_name: string; status: string; total: number; currency: string; issued_at: string; summary: { net_paid: number; balance_due: number; payment_status: string }; idempotencyKey: string };
type Payment = { id: string; sale_id: string; saleNumber: string; direction: string; method: string; status: string; provider_reference: string | null; amount: number; currency: string; note: string | null; created_at: string };
const field = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";
const methodLabels: Record<string,string> = {cash:"Efectivo",bank_transfer:"Transferencia",debit_card:"Débito",credit_card:"Crédito",wallet:"Billetera digital",other:"Otro"};
const statusLabels: Record<string,string> = {pending:"Pendiente",succeeded:"Aprobado",failed:"Rechazado",cancelled:"Cancelado"};
const directionLabels: Record<string,string> = {charge:"Cobro",refund:"Reembolso"};
const paymentLabels: Record<string,string> = {unpaid:"Sin cobrar",partial:"Parcial",paid:"Pagada",refunded:"Reembolsada"};

export function PaymentsManager({organization,organizations,sales,payments,canCreate,canUpdate,currency,error}: {
  organization:Organization; organizations:Organization[]; sales:Sale[]; payments:Payment[];
  canCreate:boolean; canUpdate:boolean; currency:string; error?:string;
}) {
  const router=useRouter();
  const money=(value:number,code=currency)=>new Intl.NumberFormat("es-AR",{style:"currency",currency:code}).format(value);
  return <main className="mx-auto min-h-screen max-w-6xl px-6 py-10">
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
      <div><a href="/dashboard" className="text-sm font-medium text-blue-700 hover:underline">← Panel</a><h1 className="mt-3 text-3xl font-semibold tracking-tight">Pagos</h1><p className="mt-2 text-slate-600">Libro de cobros, pagos pendientes y reembolsos registrados.</p></div>
      <a href={`/dashboard/sales?org=${organization.id}`} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">Ir a ventas →</a>
    </header>
    {organizations.length>1 && <label className="mb-6 grid max-w-sm gap-1 text-sm font-medium">Organización<select value={organization.id} onChange={(e)=>router.push(`/dashboard/payments?org=${e.target.value}`)} className={field}>{organizations.map((org)=><option key={org.id} value={org.id}>{org.name}</option>)}</select></label>}
    {error && <p role="alert" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {canCreate && <section className="mb-8"><h2 className="mb-4 text-xl font-semibold">Registrar movimiento</h2>
      {sales.length===0 && <div className="rounded-xl border border-dashed border-slate-300 p-6 text-sm text-slate-500">No hay ventas activas disponibles para registrar pagos.</div>}
      <div className="grid gap-4 lg:grid-cols-2">{sales.map((sale)=><article key={sale.id} className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex justify-between gap-3"><div><h3 className="font-semibold">{sale.sale_number}</h3><p className="text-sm text-slate-500">{sale.customer_name}</p></div><div className="text-right"><p className="font-semibold">{money(sale.summary.balance_due,sale.currency)}</p><p className="text-xs text-slate-500">{paymentLabels[sale.summary.payment_status] ?? sale.summary.payment_status}</p></div></div>
        <form action={recordPayment} className="mt-4 grid gap-3 border-t border-slate-100 pt-4">
          <input type="hidden" name="organizationId" value={organization.id}/><input type="hidden" name="saleId" value={sale.id}/><input type="hidden" name="idempotencyKey" value={sale.idempotencyKey}/>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-xs font-medium">Tipo<select name="direction" className={field}>{sale.summary.balance_due>0&&<option value="charge">Cobro</option>}{sale.summary.net_paid>0&&<option value="refund">Reembolso</option>}</select></label>
            <label className="grid gap-1 text-xs font-medium">Medio<select name="method" className={field}>{Object.entries(methodLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
            <label className="grid gap-1 text-xs font-medium">Importe<input required name="amount" type="number" min="0.01" max="999999999999" step="0.01" className={field}/></label>
            <label className="grid gap-1 text-xs font-medium">Registro<select name="status" className={field}><option value="succeeded">Confirmado / realizado</option><option value="pending">Pendiente de confirmación</option></select></label>
          </div>
          <label className="grid gap-1 text-xs font-medium">Referencia externa (opcional)<input name="providerReference" maxLength={160} className={field}/></label>
          <label className="grid gap-1 text-xs font-medium">Nota<textarea name="note" rows={2} maxLength={1000} className={field}/></label>
          <button className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white">Registrar movimiento</button>
          <p className="text-xs text-slate-500">Un cobro confirmado se registra como recibido. Un reembolso confirmado debe haberse realizado efectivamente fuera de esta aplicación.</p>
        </form>
      </article>)}</div>
    </section>}
    <section><div className="mb-4"><h2 className="text-xl font-semibold">Historial de movimientos</h2><p className="mt-1 text-sm text-slate-500">Los registros son auditables; los movimientos confirmados no se editan ni eliminan.</p></div>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white"><table className="w-full min-w-[780px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-3">Venta</th><th className="p-3">Tipo</th><th className="p-3">Medio</th><th className="p-3">Importe</th><th className="p-3">Estado</th><th className="p-3">Fecha</th><th className="p-3">Acción</th></tr></thead><tbody>
        {payments.length===0 && <tr><td colSpan={7} className="p-8 text-center text-slate-500">No hay movimientos registrados.</td></tr>}
        {payments.map((payment)=><tr key={payment.id} className="border-t border-slate-100"><td className="p-3 font-medium">{payment.saleNumber}</td><td className="p-3">{directionLabels[payment.direction] ?? payment.direction}</td><td className="p-3">{methodLabels[payment.method] ?? payment.method}</td><td className="p-3">{money(payment.amount,payment.currency)}</td><td className="p-3">{statusLabels[payment.status] ?? payment.status}</td><td className="p-3">{new Date(payment.created_at).toLocaleString("es-AR")}</td><td className="p-3">{canUpdate && payment.status==="pending" ? <form action={transitionPayment} className="flex gap-2"><input type="hidden" name="organizationId" value={organization.id}/><input type="hidden" name="paymentId" value={payment.id}/><button name="status" value="succeeded" className="text-xs font-semibold text-emerald-700 underline">Confirmar</button><button name="status" value="failed" className="text-xs font-semibold text-red-700 underline">Rechazar</button><button name="status" value="cancelled" className="text-xs font-semibold text-slate-600 underline">Cancelar</button></form> : <span className="text-xs text-slate-400">—</span>}</td></tr>)}
      </tbody></table></div>
    </section>
  </main>;
}
