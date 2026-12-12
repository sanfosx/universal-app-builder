import { notFound } from "next/navigation";
import { businessConfig } from "@/config/business";
import { createClient } from "@/lib/supabase/server";
import { createPublicReservation } from "@/app/dashboard/reservations/actions";

type Params=Promise<{organizationSlug:string}>;
type Query=Promise<{service?:string;resource?:string;date?:string}>;
export default async function PublicBookingPage({params,searchParams}:{params:Params;searchParams:Query}){
 const {organizationSlug}=await params;const query=await searchParams;const supabase=await createClient();
 const {data:organization}=await supabase.from("organizations").select("id,name,slug").eq("slug",organizationSlug).maybeSingle();
 if(!organization)notFound();
 const [{data:services},{data:resources}] = await Promise.all([
  supabase.from("services").select("id,name,description,duration_minutes,price").eq("organization_id",organization.id).eq("is_published",true).eq("status","active").is("archived_at",null).eq("requires_booking",true).order("name"),
  supabase.from("booking_resources").select("id,name,resource_type").eq("organization_id",organization.id).eq("is_active",true).eq("is_public",true).order("name"),
 ]);
 const selectedService=(services??[]).find(s=>s.id===query.service)??services?.[0];
 const selectedResource=(resources??[]).some(r=>r.id===query.resource)?query.resource:"";
 const selectedDate=query.date&&/^\d{4}-\d{2}-\d{2}$/.test(query.date)?query.date:new Date().toISOString().slice(0,10);
 const {data:slots,error:slotsError}=selectedService?await supabase.rpc("get_public_available_slots",{
  p_organization_slug:organization.slug,p_service_id:selectedService.id,p_date:selectedDate,
  p_resource_id:selectedResource||null,p_timezone:businessConfig.locale.timezone,
 }):{data:[],error:null};
 const money=new Intl.NumberFormat("es-AR",{style:"currency",currency:businessConfig.locale.currency});
 return <main className="mx-auto min-h-screen max-w-2xl px-6 py-12">
  <header className="mb-8 border-b border-slate-200 pb-6"><p className="text-sm font-semibold uppercase tracking-widest text-blue-700">Reservas y turnos</p><h1 className="mt-2 text-3xl font-bold">{organization.name}</h1><p className="mt-2 text-slate-600">Seleccioná un servicio, una fecha y uno de los horarios disponibles.</p></header>
  {!services?.length?<p className="rounded-xl border border-dashed p-8 text-center text-slate-500">No hay servicios habilitados para reservas.</p>:<>
   <form method="get" className="mb-5 grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-5">
    <label className="grid gap-1 text-sm font-medium">Servicio<select name="service" defaultValue={selectedService?.id} className="rounded-lg border border-slate-300 bg-white px-3 py-2">{services.map(s=><option key={s.id} value={s.id}>{s.name} · {s.duration_minutes} min · {money.format(Number(s.price))}</option>)}</select></label>
    {resources?.length?<label className="grid gap-1 text-sm font-medium">Profesional o recurso<select name="resource" defaultValue={selectedResource} className="rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Sin preferencia</option>{resources.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>:null}
    <label className="grid gap-1 text-sm font-medium">Fecha<input name="date" type="date" required value={selectedDate} className="rounded-lg border border-slate-300 bg-white px-3 py-2" readOnly/></label>
    <button className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold">Consultar horarios</button>
   </form>
   <form action={createPublicReservation} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6">
    <input type="hidden" name="organizationSlug" value={organization.slug}/><input type="hidden" name="serviceId" value={selectedService?.id}/><input type="hidden" name="resourceId" value={selectedResource}/>
    <input type="hidden" name="guestName" value=""/><input type="hidden" name="guestEmail" value=""/>
    <label className="grid gap-1 text-sm font-medium">Horario disponible<select name="localStart" required disabled={!slots?.length} className="rounded-lg border border-slate-300 px-3 py-2">
     <option value="">Seleccioná un horario</option>{(slots??[]).map((slot:{local_start:string})=>{const value=slot.local_start.replace(" ","T").slice(0,16);return <option key={value} value={value}>{value.slice(11,16)}</option>;})}
    </select></label>
    {slotsError?<p className="text-sm text-red-700">No se pudieron consultar los horarios.</p>:!slots?.length?<p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">No hay horarios disponibles para esa fecha y recurso. Probá otra fecha o consultá con el negocio.</p>:<p className="text-xs text-slate-500">Zona horaria: {businessConfig.locale.timezone}. Los horarios se vuelven a validar al enviar la solicitud.</p>}
    <label className="grid gap-1 text-sm font-medium">Nombre y apellido<input name="guestName" required minLength={2} maxLength={160} autoComplete="name" className="rounded-lg border border-slate-300 px-3 py-2"/></label>
    <label className="grid gap-1 text-sm font-medium">Correo electrónico<input name="guestEmail" type="email" required maxLength={254} autoComplete="email" className="rounded-lg border border-slate-300 px-3 py-2"/></label>
    <label className="grid gap-1 text-sm font-medium">Teléfono (opcional)<input name="guestPhone" type="tel" maxLength={40} autoComplete="tel" className="rounded-lg border border-slate-300 px-3 py-2"/></label>
    <button disabled={!slots?.length} className="mt-2 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white enabled:hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50">Solicitar turno</button>
   </form>
  </>}
 </main>;
}
