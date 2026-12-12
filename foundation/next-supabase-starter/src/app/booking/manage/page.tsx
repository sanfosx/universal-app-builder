import { createHash } from "node:crypto";
import { businessConfig } from "@/config/business";
import { createClient } from "@/lib/supabase/server";
import { managePublicReservation } from "@/app/dashboard/reservations/actions";

type Params=Promise<{token?:string;created?:string;updated?:string}>;
export default async function ManageBookingPage({searchParams}:{searchParams:Params}){
 const params=await searchParams;const token=params.token??"";
 if(token.length<32||token.length>128)return <main className="mx-auto max-w-xl px-6 py-16"><h1 className="text-2xl font-semibold">Enlace no válido</h1></main>;
 const tokenHash=createHash("sha256").update(token).digest("hex");
 const supabase=await createClient();
 const {data,error}=await supabase.rpc("get_public_reservation",{p_token_hash:tokenHash});
 const reservation=Array.isArray(data)?data[0]:data;
 if(error||!reservation)return <main className="mx-auto max-w-xl px-6 py-16"><h1 className="text-2xl font-semibold">Enlace no disponible</h1><p className="mt-3 text-slate-600">El enlace venció, fue revocado o la reserva ya no está disponible.</p></main>;
 const money=new Intl.NumberFormat("es-AR",{style:"currency",currency:reservation.currency??businessConfig.locale.currency});
 const date=new Date(reservation.starts_at).toLocaleString("es-AR",{timeZone:businessConfig.locale.timezone,dateStyle:"full",timeStyle:"short"});
 const terminal=["cancelled","completed","no_show"].includes(reservation.booking_status);
 const status=reservation.booking_status==="pending"?"Pendiente de confirmación":reservation.booking_status==="confirmed"?"Confirmada":reservation.booking_status==="cancelled"?"Cancelada":reservation.booking_status==="completed"?"Finalizada":"Ausente";
 return <main className="mx-auto min-h-screen max-w-xl px-6 py-12"><p className="text-sm font-semibold uppercase tracking-widest text-blue-700">Gestión de reserva</p><h1 className="mt-2 text-3xl font-bold">{reservation.organization_name}</h1>
  <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6"><p className="text-sm text-slate-500">Reserva de {reservation.guest_name}</p><h2 className="mt-2 text-xl font-semibold">{reservation.service_name}</h2><p className="mt-3">{date}</p><p className="mt-2 font-semibold">{money.format(Number(reservation.price))}</p><p className="mt-3 inline-flex rounded-full bg-slate-100 px-3 py-1 text-sm">{status}</p>
   {params.created==="1"&&<p className="mt-4 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">Solicitud registrada. Conservá este enlace para consultar, reprogramar o cancelar.</p>}
   {params.updated==="1"&&<p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">La reserva fue actualizada.</p>}
   {!terminal&&<div className="mt-6 grid gap-4 border-t pt-5"><form action={managePublicReservation} className="grid gap-3"><input type="hidden" name="token" value={token}/><input type="hidden" name="action" value="reschedule"/><label className="grid gap-1 text-sm font-medium">Solicitar otro horario<input type="datetime-local" name="localStart" required className="rounded-lg border border-slate-300 px-3 py-2"/></label><button className="rounded-lg border px-4 py-2 text-sm font-semibold">Reprogramar</button></form><form action={managePublicReservation}><input type="hidden" name="token" value={token}/><input type="hidden" name="action" value="cancel"/><button className="text-sm font-semibold text-red-700 underline">Cancelar reserva</button></form></div>}
  </section>
 </main>;
}
