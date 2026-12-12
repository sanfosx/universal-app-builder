"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ProductImageField } from "../products/product-image-field";
import {
  archiveService, createService, updateService, createServiceCategory,
  updateServiceCategory, archiveServiceCategory,
} from "./actions";

type Category={id:string;name:string};
type Service={
 id:string;name:string;slug:string;description:string|null;duration_minutes:number;price:number;cost:number|null;
 tax_rate:number;discount_rate:number;image_url:string|null;status:"active"|"inactive";
 is_published:boolean;is_featured:boolean;requires_booking:boolean;buffer_before_minutes:number;
 buffer_after_minutes:number;capacity:number;category_id:string|null;
};
type Organization={id:string;name:string};
const field="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";

function ServiceFields({service,categories,organizationId}:{service?:Service;categories:Category[];organizationId:string}){
 return <>
  <label className="grid gap-1 text-sm font-medium">Nombre<input name="name" required maxLength={160} defaultValue={service?.name??""} className={field}/></label>
  <label className="grid gap-1 text-sm font-medium">Categoría<select name="categoryId" defaultValue={service?.category_id??""} className={field}><option value="">Sin categoría</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
  <label className="grid gap-1 text-sm font-medium">Duración (minutos)<input name="durationMinutes" type="number" min="5" max="10080" required defaultValue={service?.duration_minutes??60} className={field}/></label>
  <label className="grid gap-1 text-sm font-medium">Precio<input name="price" type="number" min="0" step="0.01" required defaultValue={service?.price??0} className={field}/></label>
  <label className="grid gap-1 text-sm font-medium">Costo interno<input name="cost" type="number" min="0" step="0.01" defaultValue={service?.cost??""} className={field}/></label>
  <label className="grid gap-1 text-sm font-medium">Impuesto (%)<input name="taxRate" type="number" min="0" max="100" step="0.01" defaultValue={service?.tax_rate??0} className={field}/></label>
  <label className="grid gap-1 text-sm font-medium">Descuento (%)<input name="discountRate" type="number" min="0" max="100" step="0.01" defaultValue={service?.discount_rate??0} className={field}/></label>
  <label className="grid gap-1 text-sm font-medium">Capacidad simultánea<input name="capacity" type="number" min="1" max="10000" defaultValue={service?.capacity??1} className={field}/></label>
  <label className="grid gap-1 text-sm font-medium">Margen previo (min)<input name="bufferBeforeMinutes" type="number" min="0" max="1440" defaultValue={service?.buffer_before_minutes??0} className={field}/></label>
  <label className="grid gap-1 text-sm font-medium">Margen posterior (min)<input name="bufferAfterMinutes" type="number" min="0" max="1440" defaultValue={service?.buffer_after_minutes??0} className={field}/></label>
  <ProductImageField organizationId={organizationId} bucket="service-images" defaultValue={service?.image_url??""}/>
  <label className="grid gap-1 text-sm font-medium md:col-span-2">Descripción<textarea name="description" maxLength={5000} rows={3} defaultValue={service?.description??""} className={field}/></label>
  <label className="grid gap-1 text-sm font-medium">Requiere turno<select name="requiresBooking" defaultValue={String(service?.requires_booking??true)} className={field}><option value="true">Sí</option><option value="false">No</option></select></label>
  <label className="grid gap-1 text-sm font-medium">Publicación<select name="isPublished" defaultValue={String(service?.is_published??false)} className={field}><option value="false">Borrador</option><option value="true">Publicado</option></select></label>
  <label className="grid gap-1 text-sm font-medium">Destacado<select name="isFeatured" defaultValue={String(service?.is_featured??false)} className={field}><option value="false">No</option><option value="true">Sí</option></select></label>
  <label className="grid gap-1 text-sm font-medium">Estado<select name="status" defaultValue={service?.status??"active"} className={field}><option value="active">Activo</option><option value="inactive">Inactivo</option></select></label>
 </>;
}

export function ServicesManager({services,categories,organizations,organizationId,canCreate,canUpdate,query,status,category,currency,error}:{
 services:Service[];categories:Category[];organizations:Organization[];organizationId:string;
 canCreate:boolean;canUpdate:boolean;query:string;status:string;category:string;currency:string;error?:string;
}){
 const router=useRouter();const [term,setTerm]=useState(query);
 function navigate(next:Record<string,string>){
  const params=new URLSearchParams({org:organizationId,q:query,status,category});
  for(const [key,value] of Object.entries(next)){if(value)params.set(key,value);else params.delete(key);}
  router.push(`/dashboard/services?${params.toString()}`);
 }
 const money=new Intl.NumberFormat("es-AR",{style:"currency",currency});
 return <main className="mx-auto min-h-screen max-w-6xl px-6 py-10">
  <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
   <div><a href="/dashboard" className="text-sm font-medium text-blue-700 hover:underline">← Panel</a><h1 className="mt-3 text-3xl font-semibold">Servicios</h1><p className="mt-2 text-slate-600">Tarifas, duración, disponibilidad y publicación.</p></div>
   <p className="text-sm text-slate-500">{services.length} servicios</p>
  </header>
  {organizations.length>1&&<label className="mb-6 grid max-w-sm gap-1 text-sm font-medium">Organización<select value={organizationId} onChange={e=>navigate({org:e.target.value})} className={field}>{organizations.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>}
  {canCreate&&<section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6"><h2 className="text-lg font-semibold">Nuevo servicio</h2>
   <form action={createService} className="mt-5 grid gap-4 md:grid-cols-2"><input type="hidden" name="organizationId" value={organizationId}/><ServiceFields categories={categories} organizationId={organizationId}/><button className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white md:col-span-2">Guardar servicio</button></form>
  </section>}
  {(canCreate||canUpdate)&&<section className="mb-8 rounded-2xl border border-slate-200 p-5"><h2 className="font-semibold">Categorías de servicios</h2>
   <div className="mt-3 grid gap-3 sm:grid-cols-2">{categories.map(c=><div key={c.id} className="rounded-lg border border-slate-200 p-3">
    <form action={updateServiceCategory} className="flex gap-2"><input type="hidden" name="organizationId" value={organizationId}/><input type="hidden" name="categoryId" value={c.id}/><input name="name" required maxLength={80} defaultValue={c.name} disabled={!canUpdate} className={field}/>{canUpdate&&<button className="rounded-lg border px-3 text-sm">Guardar</button>}</form>
    {canUpdate&&<form action={archiveServiceCategory} className="mt-2"><input type="hidden" name="organizationId" value={organizationId}/><input type="hidden" name="categoryId" value={c.id}/><button className="text-xs text-red-700 underline">Desactivar</button></form>}
   </div>)}</div>
   {canCreate&&<form action={createServiceCategory} className="mt-4 flex gap-2"><input type="hidden" name="organizationId" value={organizationId}/><input name="name" required maxLength={80} placeholder="Nueva categoría" className={field}/><button className="rounded-lg border px-4 text-sm">Crear categoría</button></form>}
  </section>}
  <section><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Listado</h2><div className="flex flex-wrap gap-2">
   <input value={term} onChange={e=>setTerm(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")navigate({q:term});}} placeholder="Buscar servicio" className={field}/>
   <button onClick={()=>navigate({q:term})} className="rounded-lg border px-4 text-sm">Buscar</button>
   <select value={status} onChange={e=>navigate({status:e.target.value})} className={field}><option value="">Todos</option><option value="active">Activos</option><option value="inactive">Inactivos</option></select>
   <select value={category} onChange={e=>navigate({category:e.target.value})} className={field}><option value="">Todas las categorías</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
  </div></div>
  {error?<p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>:services.length===0?<p className="rounded-xl border border-dashed p-10 text-center text-slate-500">Todavía no hay servicios.</p>:
   <div className="grid gap-4 md:grid-cols-2">{services.map(s=><article key={s.id} className="rounded-2xl border border-slate-200 bg-white p-5">
    <div className="flex gap-4">{s.image_url?<Image src={s.image_url} alt={s.name} width={88} height={88} unoptimized className="h-22 w-22 rounded-lg object-cover"/>:<div className="flex h-22 w-22 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-400">Sin imagen</div>}
     <div className="min-w-0 flex-1"><h3 className="font-semibold">{s.name}</h3><p className="mt-1 text-sm text-slate-500">{s.duration_minutes} min · {s.requires_booking?"Con turno":"Sin turno"}</p><p className="mt-2 font-semibold">{money.format(Number(s.price))}</p><p className="text-xs text-slate-500">{s.is_published?"Publicado":"Borrador"} · {s.status==="active"?"Activo":"Inactivo"}</p></div>
    </div>
    {canUpdate&&<form action={updateService} className="mt-5 grid gap-3 border-t border-slate-100 pt-4 md:grid-cols-2"><input type="hidden" name="organizationId" value={organizationId}/><input type="hidden" name="serviceId" value={s.id}/><ServiceFields service={s} categories={categories} organizationId={organizationId}/><button className="rounded-lg border px-4 py-2 text-sm md:col-span-2">Guardar cambios</button></form>}
    {canUpdate&&<form action={archiveService} className="mt-3"><input type="hidden" name="organizationId" value={organizationId}/><input type="hidden" name="serviceId" value={s.id}/><button className="text-sm text-red-700 underline">Archivar servicio</button></form>}
   </article>)}</div>}
  </section>
 </main>;
}
