import { notFound } from "next/navigation";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";

export default async function PublicServicesPage({params}:{params:Promise<{organizationSlug:string}>}){
 const {organizationSlug}=await params;const supabase=await createClient();
 const {data:organization}=await supabase.from("organizations").select("id,name,slug").eq("slug",organizationSlug).maybeSingle();
 if(!organization)notFound();
 const [{data:services},{data:categories}]=await Promise.all([
  supabase.from("services").select("id,name,description,duration_minutes,price,image_url,is_featured,category_id,requires_booking")
   .eq("organization_id",organization.id).eq("is_published",true).eq("status","active").is("archived_at",null).order("is_featured",{ascending:false}).order("name"),
  supabase.from("service_categories").select("id,name").eq("organization_id",organization.id).eq("is_active",true).order("sort_order").order("name"),
 ]);
 const items=services??[];
 return <main className="mx-auto min-h-screen max-w-6xl px-6 py-12">
  <header className="mb-10 border-b border-slate-200 pb-6"><p className="text-sm font-semibold uppercase tracking-widest text-blue-700">Servicios</p><h1 className="mt-2 text-4xl font-bold tracking-tight">{organization.name}</h1><p className="mt-3 text-slate-600">Servicios disponibles y tarifas.</p></header>
  {(categories??[]).map(category=>{const rows=items.filter(s=>s.category_id===category.id);if(!rows.length)return null;return <section key={category.id} className="mb-10"><h2 className="mb-4 text-2xl font-semibold">{category.name}</h2><div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{rows.map(s=><article key={s.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">{s.image_url?<Image src={s.image_url} alt={s.name} width={800} height={520} unoptimized className="h-48 w-full object-cover"/>:<div className="h-48 bg-slate-100"/>}<div className="p-5"><h3 className="font-semibold">{s.name}</h3>{s.description&&<p className="mt-2 text-sm text-slate-600">{s.description}</p>}<p className="mt-3 text-sm text-slate-500">{s.duration_minutes} min · {s.requires_booking?"Con turno":"Sin turno"}</p><p className="mt-2 text-xl font-bold">{new Intl.NumberFormat("es-AR",{style:"currency",currency:process.env.NEXT_PUBLIC_DEFAULT_CURRENCY??"ARS"}).format(Number(s.price))}</p></div></article>)}</div></section>;})}
  {items.some(s=>!s.category_id)&&<section className="mb-10"><h2 className="mb-4 text-2xl font-semibold">Otros servicios</h2><div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{items.filter(s=>!s.category_id).map(s=><article key={s.id} className="rounded-2xl border border-slate-200 p-5"><h3 className="font-semibold">{s.name}</h3><p className="mt-2 text-sm text-slate-500">{s.duration_minutes} min</p><p className="mt-2 font-bold">{new Intl.NumberFormat("es-AR",{style:"currency",currency:process.env.NEXT_PUBLIC_DEFAULT_CURRENCY??"ARS"}).format(Number(s.price))}</p></article>)}</div></section>}
  {items.length===0&&<p className="rounded-2xl border border-dashed p-10 text-center text-slate-500">Todavía no hay servicios publicados.</p>}
 </main>;
}
