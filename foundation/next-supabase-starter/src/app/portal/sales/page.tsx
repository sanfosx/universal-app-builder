import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type Sale = { id:string; sale_number:string; customer_name:string; status:string; total:number; currency:string; issued_at:string; void_reason:string|null };
type Item = { id:string; sale_id:string; product_name:string; variant_name:string|null; quantity:number; line_total:number };
type Summary = { sale_id:string; net_paid:number; balance_due:number; payment_status:string };
type Payment = { id:string; sale_id:string; direction:string; method:string; status:string; amount:number; currency:string; created_at:string; provider_reference:string|null };

const paymentLabels:Record<string,string>={unpaid:"Sin pagar",partial:"Pago parcial",paid:"Pagada",refunded:"Reembolsada"};
const statusLabels:Record<string,string>={issued:"Emitida",voided:"Anulada"};
const methodLabels:Record<string,string>={cash:"Efectivo",bank_transfer:"Transferencia",debit_card:"Débito",credit_card:"Crédito",wallet:"Billetera digital",other:"Otro"};

export default async function PortalSalesPage(){
  const supabase=await createClient();
  const {data:auth,error}=await supabase.auth.getUser();
  if(error||!auth.user) redirect("/login");

  const {data:saleRows}=await supabase.from("sales")
    .select("id,sale_number,customer_name,status,total,currency,issued_at,void_reason")
    .eq("customer_user_id",auth.user.id).order("issued_at",{ascending:false}).limit(100);
  const sales=(saleRows??[]) as Sale[];
  const ids=sales.map((sale)=>sale.id);
  const [{data:itemRows},{data:summaryRows},{data:paymentRows}]=await Promise.all([
    ids.length?supabase.from("sale_items").select("id,sale_id,product_name,variant_name,quantity,line_total").in("sale_id",ids):Promise.resolve({data:[]}),
    ids.length?supabase.from("sale_payment_summary").select("sale_id,net_paid,balance_due,payment_status").in("sale_id",ids):Promise.resolve({data:[]}),
    ids.length?supabase.from("payment_transactions").select("id,sale_id,direction,method,status,amount,currency,created_at,provider_reference").in("sale_id",ids).order("created_at",{ascending:false}):Promise.resolve({data:[]})
  ]);
  const items=(itemRows??[]) as Item[], summaries=(summaryRows??[]) as Summary[], payments=(paymentRows??[]) as Payment[];
  const itemMap=new Map<string,Item[]>(), summaryMap=new Map(summaries.map((s)=>[s.sale_id,s]));
  for(const item of items){const list=itemMap.get(item.sale_id)??[];list.push(item);itemMap.set(item.sale_id,list);}
  const money=(value:number,currency:string)=>new Intl.NumberFormat("es-AR",{style:"currency",currency}).format(value);

  return <main className="mx-auto min-h-screen max-w-4xl px-6 py-12">
    <a href="/portal/profile" className="text-sm font-medium text-blue-700 hover:underline">← Mi perfil</a>
    <h1 className="mt-4 text-3xl font-semibold tracking-tight">Mis compras</h1>
    <p className="mt-2 text-slate-600">Consultá tus ventas emitidas y el historial de pagos.</p>
    {sales.length===0&&<div className="mt-8 rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">Todavía no hay ventas vinculadas a tu cuenta.</div>}
    <div className="mt-8 grid gap-4">{sales.map((sale)=>{
      const summary=summaryMap.get(sale.id)??{net_paid:0,balance_due:sale.total,payment_status:"unpaid"};
      return <article key={sale.id} className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap justify-between gap-3"><div><h2 className="font-semibold">{sale.sale_number}</h2><p className="mt-1 text-sm text-slate-500">{new Date(sale.issued_at).toLocaleDateString("es-AR")} · {statusLabels[sale.status]??sale.status}</p></div><div className="text-right"><p className="font-semibold">{money(sale.total,sale.currency)}</p><p className="text-xs text-slate-500">{paymentLabels[summary.payment_status]??summary.payment_status}</p></div></div>
        <div className="mt-4 divide-y rounded-lg border border-slate-100">{(itemMap.get(sale.id)??[]).map((item)=><div key={item.id} className="flex justify-between gap-3 px-3 py-2 text-sm"><span>{item.quantity} × {item.product_name}{item.variant_name?` · ${item.variant_name}`:""}</span><span>{money(item.line_total,sale.currency)}</span></div>)}</div>
        <div className="mt-4 grid gap-2 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-2"><p>Cobrado neto: <strong>{money(summary.net_paid,sale.currency)}</strong></p><p>Saldo: <strong>{money(summary.balance_due,sale.currency)}</strong></p></div>
        {payments.filter((p)=>p.sale_id===sale.id).length>0&&<div className="mt-4"><h3 className="text-sm font-semibold">Movimientos</h3><ul className="mt-2 grid gap-2">{payments.filter((p)=>p.sale_id===sale.id).map((p)=><li key={p.id} className="flex flex-wrap justify-between gap-2 text-xs text-slate-600"><span>{p.direction==="refund"?"Reembolso":"Pago"} · {methodLabels[p.method]??p.method} · {p.status==="succeeded"?"Confirmado":p.status==="pending"?"Pendiente":p.status}</span><span>{money(p.amount,p.currency)} · {new Date(p.created_at).toLocaleDateString("es-AR")}</span></li>)}</ul></div>}
        {sale.status==="voided"&&sale.void_reason&&<p className="mt-3 text-sm text-red-700">Anulación: {sale.void_reason}</p>}
      </article>;
    })}</div>
    <p className="mt-8 text-xs text-slate-500">Este resumen es informativo y no reemplaza una factura o comprobante fiscal.</p>
  </main>;
}
