import { notFound } from "next/navigation";
import { businessConfig } from "@/config/business";
import { createClient } from "@/lib/supabase/server";
import { createPublicReservation } from "@/app/dashboard/reservations/actions";

export default async function PublicBookingPage({params}:{params:Promise<{organizationSlug:string}>}){
 const {organizationSlug}=await params;const supabase=await createClient();
 const {data:organization}=await supabase.from("organizations").select("id,name,slug").eq("slug",organizationSlug).maybeSingle();
 if(!organization)notFound();
 const [{data:services},{data:resources}] = await Promise.all([
  supabase.from("services").select("id,name,description,duration_minutes,price").eq("organization_id",organization.id).eq("is_published",true).eq("status","active").is("archived_at",null).eq("requires_booking",true).order("name"),
  supabase.from("booking_resources").select("id,name,resource_type").eq("organization_id",organization.id).eq("is_active",true).eq("is_public",true).order("name"),
 ]);
 const money=new Intl.NumberFormat("es-AR",{style:"currency",currency:businessConfig.locale.currency});
 return <main className="mx-auto min-h-screen max-w-2xl px-6 py-12">
  <header className="mb-8 border-b border-slate-200 pb-6"><p className="text-sm font-semibold uppercase tracking-widest text-blue-700">Reservas y turnos</p><h1 className="mt-2 text-3xl font-bold">{organization.name}</h1><p className="mt-2 text-slate-600">Elegí un servicio y solicitá tu turno. La disponibilidad se valida al procesar la solicitud.</p></header>
  {!services?.length?<p className="rounded-xl border border-dashed p-8 text-center text-slate-500">No hay servicios habilitados para reservas.</p>:<form action={createPublicReservation} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6">
   <input type="hidden" name="organizationSlug" value={organization.slug}/>
   <label className="grid gap-1 text-sm font-medium">Servicio<select name="serviceId" required className="rounded-lg border border-slate-300 px-3 py-2">{services.map(s=><option key={s.id} value={s.id}>{s.name} · {s.duration_minutes} min · {money.format(Number(s.price))}</option>)}</select></label>
   {resources?.length?<label className="grid gap-1 text-sm font-medium">Profesional o recurso<select name="resourceId" className="rounded-lg border border-slate-300 px-3 py-2"><option value="">Sin preferencia</option>{resources.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>:<input type="hidden" name="resourceId" value=""/>}
   <label className="grid gap-1 text-sm font-medium">Fecha y hora local<input name="localStart" type="datetime-local" required className="rounded-lg border border-slate-300 px-3 py-2"/></label>
   <p className="text-xs text-slate-500">Zona horaria: {businessConfig.locale.timezone}. Solo se aceptan horarios incluidos en la agenda configurada. La solicitud queda pendiente durante 20 minutos mientras se confirma.</p>
   <label className="grid gap-1 text-sm font-medium">Nombre y apellido<input name="guestName" required minLength={2} maxLength={160} autoComplete="name" className="rounded-lg border border-slate-300 px-3 py-2"/></label>
   <label className="grid gap-1 text-sm font-medium">Correo electrónico<input name="guestEmail" type="email" required maxLength={254} autoComplete="email" className="rounded-lg border border-slate-300 px-3 py-2"/></label>
   <label className="grid gap-1 text-sm font-medium">Teléfono (opcional)<input name="guestPhone" type="tel" maxLength={40} autoComplete="tel" className="rounded-lg border border-slate-300 px-3 py-2"/></label>
   <button className="mt-2 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800">Solicitar turno</button>
  </form>}
 </main>;
}
