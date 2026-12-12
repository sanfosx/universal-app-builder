"use client";

import { useRouter } from "next/navigation";
import { businessConfig } from "@/config/business";
import { createAvailabilityException, createAvailabilityRule, createBookingResource, updateReservationStatus } from "./actions";

type Org={id:string;name:string;slug:string};
type Resource={id:string;name:string;resource_type:string;capacity:number;is_active:boolean;is_public:boolean};
type Rule={id:string;resource_id:string|null;weekday:number;starts_at:string;ends_at:string;timezone:string;slot_interval_minutes:number;is_active:boolean};
type Exception={id:string;resource_id:string|null;exception_date:string;starts_at:string;ends_at:string;is_available:boolean;reason:string|null};
type Reservation={id:string;service_name:string;guest_name:string;guest_email:string;guest_phone:string|null;starts_at:string;ends_at:string;status:string;price:number;currency:string;resource_id:string|null};
type Audit={id:number;reservation_id:string;actor_type:string;action:string;created_at:string};
const field="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";
const days=["Domingo","Lunes","Martes","Miércoles","Jueves","Viernes","Sábado"];
const labels:Record<string,string>={pending:"Pendiente",confirmed:"Confirmada",cancelled:"Cancelada",completed:"Finalizada",no_show:"Ausente"};

export function ReservationsManager({organization,organizations,reservations,resources,rules,exceptions,audit,canUpdate,canManageAvailability,status,date,currency,error}:{
 organization:Org;organizations:Org[];reservations:Reservation[];resources:Resource[];rules:Rule[];exceptions:Exception[];audit:Audit[];
 canUpdate:boolean;canManageAvailability:boolean;status:string;date:string;currency:string;error?:string;
}){
 const router=useRouter();
 const money=new Intl.NumberFormat("es-AR",{style:"currency",currency});
 const navigate=(next:Record<string,string>)=>{
  const p=new URLSearchParams({org:organization.id});
  if(status)p.set("status",status);if(date)p.set("date",date);
  Object.entries(next).forEach(([k,v])=>v?p.set(k,v):p.delete(k));
  router.push("/dashboard/reservations?"+p.toString());
 };
 return <main className="mx-auto min-h-screen max-w-6xl px-6 py-10">
  <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
   <div><a href="/dashboard" className="text-sm font-medium text-blue-700 hover:underline">← Panel</a><h1 className="mt-3 text-3xl font-semibold">Reservas y turnos</h1><p className="mt-2 text-slate-600">Agenda, disponibilidad, recursos y seguimiento.</p></div>
   <a href={"/book/"+organization.slug} target="_blank" rel="noreferrer" className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white">Abrir página de reservas</a>
  </header>
  {organizations.length>1&&<label className="mb-6 grid max-w-sm gap-1 text-sm font-medium">Organización<select value={organization.id} onChange={e=>navigate({org:e.target.value})} className={field}>{organizations.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>}
  {canManageAvailability&&<section className="mb-8 grid gap-5 lg:grid-cols-2">
   <div className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-semibold">Recursos y profesionales</h2><p className="mt-1 text-sm text-slate-500">Agendas independientes para personal, salas o equipos.</p>
    <form action={createBookingResource} className="mt-4 grid gap-3"><input type="hidden" name="organizationId" value={organization.id}/><input name="name" required minLength={2} maxLength={120} placeholder="Ej. Agenda general / Profesional" className={field}/>
     <div className="grid grid-cols-2 gap-2"><select name="resourceType" className={field}><option value="staff">Profesional</option><option value="room">Sala</option><option value="equipment">Equipo</option><option value="other">Otro</option></select><input name="capacity" type="number" min="1" max="1000" defaultValue="1" className={field}/></div>
     <select name="isPublic" className={field}><option value="true">Visible al reservar</option><option value="false">Solo administración</option></select><button className="rounded-lg border px-4 py-2 text-sm font-semibold">Crear recurso</button>
    </form>
    <div className="mt-4 space-y-2">{resources.map(r=><div key={r.id} className="flex justify-between rounded-lg bg-slate-50 p-3 text-sm"><span>{r.name} · {r.resource_type}</span><span>Cap. {r.capacity}</span></div>)}</div>
   </div>
   <div className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-semibold">Horario semanal</h2><p className="mt-1 text-sm text-slate-500">Las reservas solo se aceptan dentro de estos rangos.</p>
    <form action={createAvailabilityRule} className="mt-4 grid gap-3"><input type="hidden" name="organizationId" value={organization.id}/><select name="resourceId" className={field}><option value="">Agenda general</option>{resources.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select>
     <div className="grid grid-cols-2 gap-2"><select name="weekday" className={field}>{days.map((d,i)=><option key={d} value={i}>{d}</option>)}</select><input name="timezone" defaultValue={businessConfig.locale.timezone} required className={field}/></div>
     <div className="grid grid-cols-3 gap-2"><input name="startsAt" type="time" defaultValue="09:00" required className={field}/><input name="endsAt" type="time" defaultValue="17:00" required className={field}/><input name="slotIntervalMinutes" type="number" min="5" max="240" defaultValue="15" className={field}/></div>
     <button className="rounded-lg border px-4 py-2 text-sm font-semibold">Agregar horario</button>
    </form>
    <div className="mt-4 space-y-1">{rules.map(r=><p key={r.id} className="text-xs text-slate-600">{days[r.weekday]} · {r.starts_at.slice(0,5)}–{r.ends_at.slice(0,5)} · {r.resource_id?resources.find(x=>x.id===r.resource_id)?.name??"Recurso":"General"}</p>)}</div>
   </div>
   <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2"><h2 className="font-semibold">Excepciones de agenda</h2><p className="mt-1 text-sm text-slate-500">Bloqueá períodos o habilitá horarios especiales para una fecha.</p>
    <form action={createAvailabilityException} className="mt-4 grid gap-3 md:grid-cols-6"><input type="hidden" name="organizationId" value={organization.id}/><select name="resourceId" className={field}><option value="">General</option>{resources.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select><input name="exceptionDate" type="date" required className={field}/><input name="startsAt" type="time" defaultValue="09:00" required className={field}/><input name="endsAt" type="time" defaultValue="17:00" required className={field}/><select name="isAvailable" className={field}><option value="false">Bloquear</option><option value="true">Habilitar</option></select><input name="reason" placeholder="Motivo (opcional)" className={field}/><button className="rounded-lg border px-4 py-2 text-sm font-semibold md:col-span-6">Guardar excepción</button></form>
    <div className="mt-3 flex flex-wrap gap-2">{exceptions.map(e=><span key={e.id} className="rounded-full bg-slate-100 px-3 py-1 text-xs">{e.exception_date} · {e.is_available?"Disponible":"Bloqueado"} · {e.starts_at.slice(0,5)}–{e.ends_at.slice(0,5)}</span>)}</div>
   </div>
  </section>}
  <section><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">Agenda de reservas</h2><div className="flex flex-wrap gap-2"><input type="date" value={date} onChange={e=>navigate({date:e.target.value})} className={field}/><select value={status} onChange={e=>navigate({status:e.target.value})} className={field}><option value="">Todos los estados</option>{Object.entries(labels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></div></div>
   {error?<p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>:reservations.length===0?<p className="rounded-xl border border-dashed p-10 text-center text-slate-500">No hay reservas para los filtros seleccionados.</p>:<div className="space-y-3">{reservations.map(r=><article key={r.id} className="rounded-xl border border-slate-200 bg-white p-4"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="font-semibold">{r.service_name} · {r.guest_name}</p><p className="mt-1 text-sm text-slate-600">{new Date(r.starts_at).toLocaleString("es-AR",{timeZone:businessConfig.locale.timezone,dateStyle:"medium",timeStyle:"short"})} – {new Date(r.ends_at).toLocaleTimeString("es-AR",{timeZone:businessConfig.locale.timezone,timeStyle:"short"})}</p><p className="mt-1 text-xs text-slate-500">{r.guest_email}{r.guest_phone?" · "+r.guest_phone:""} · {money.format(Number(r.price))}</p></div><div className="flex items-center gap-3"><span className="rounded-full bg-slate-100 px-3 py-1 text-xs">{labels[r.status]??r.status}</span>{canUpdate&&<form action={updateReservationStatus} className="flex gap-2"><input type="hidden" name="organizationId" value={organization.id}/><input type="hidden" name="reservationId" value={r.id}/><select name="status" defaultValue={r.status} className={field}><option value="pending">Pendiente</option><option value="confirmed">Confirmar</option><option value="cancelled">Cancelar</option><option value="completed">Finalizar</option><option value="no_show">Ausente</option></select><button className="rounded-lg border px-3 text-sm">Actualizar</button></form>}</div></div></article>)}</div>}
  </section>
  <section className="mt-10"><h2 className="mb-3 text-xl font-semibold">Actividad reciente</h2>{audit.length===0?<p className="text-sm text-slate-500">Todavía no hay eventos registrados.</p>:<div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">{audit.slice(0,12).map(event=><div key={event.id} className="flex flex-wrap justify-between gap-2 px-4 py-3 text-sm"><span><strong>{event.action}</strong> · {event.actor_type==="customer_link"?"Cliente (enlace seguro)":event.actor_type==="staff"?"Personal":"Sistema"}</span><time className="text-xs text-slate-500">{new Date(event.created_at).toLocaleString("es-AR",{timeZone:businessConfig.locale.timezone})}</time></div>)}</div>}</section>
 </main>;
}
