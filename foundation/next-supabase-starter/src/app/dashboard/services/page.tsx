import { redirect } from "next/navigation";
import { hasOrganizationPermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { ServicesManager } from "./services-manager";

type SearchParams=Promise<{org?:string;q?:string;status?:string;category?:string}>;
export default async function ServicesPage({searchParams}:{searchParams:SearchParams}){
 const params=await searchParams;const supabase=await createClient();
 const {data:auth,error}=await supabase.auth.getUser();if(error||!auth.user)redirect("/login");
 const {data:isPlatformAdmin}=await supabase.rpc("is_platform_admin");
 const {data:memberships}=await supabase.from("organization_members").select("organization_id").eq("user_id",auth.user.id);
 const ids=(memberships??[]).map(m=>m.organization_id);
 const orgQuery=supabase.from("organizations").select("id,name").order("created_at");
 const {data:orgData}=isPlatformAdmin?await orgQuery:await orgQuery.in("id",ids);
 const organizations=orgData??[];
 if(!organizations.length)return <main className="mx-auto max-w-5xl px-6 py-12"><h1 className="text-3xl font-semibold">Servicios</h1><p className="mt-3 text-slate-600">No tenés organizaciones disponibles.</p></main>;
 const organization=organizations.find(o=>o.id===params.org)??organizations[0];
 const canRead=await hasOrganizationPermission(organization.id,"services.read");
 if(!canRead)return <main className="mx-auto max-w-5xl px-6 py-12"><h1 className="text-3xl font-semibold">Servicios</h1><p className="mt-2 text-slate-600">No tenés permisos para administrar servicios.</p></main>;
 const canCreate=await hasOrganizationPermission(organization.id,"services.create");
 const canUpdate=await hasOrganizationPermission(organization.id,"services.update");
 const query=(params.q??"").trim().slice(0,80).replace(/[%,.*()\\"]/g," ");
 const status=["active","inactive"].includes(params.status??"")?params.status!:"";
 const category=params.category??"";
 const [{data:services,error:servicesError},{data:categories}]=await Promise.all([
  (()=>{let request=supabase.from("services").select("id,name,slug,description,duration_minutes,price,cost,tax_rate,discount_rate,image_url,status,is_published,is_featured,requires_booking,buffer_before_minutes,buffer_after_minutes,capacity,category_id").eq("organization_id",organization.id).is("archived_at",null).order("created_at",{ascending:false});
   if(status)request=request.eq("status",status);if(category)request=request.eq("category_id",category);
   if(query)request=request.ilike("name",`%${query}%`);return request.limit(100);})(),
  supabase.from("service_categories").select("id,name").eq("organization_id",organization.id).eq("is_active",true).order("sort_order").order("name"),
 ]);
 return <ServicesManager services={services??[]} categories={categories??[]} organizations={organizations} organizationId={organization.id}
  canCreate={canCreate} canUpdate={canUpdate} query={params.q??""} status={status} category={category}
  currency={process.env.NEXT_PUBLIC_DEFAULT_CURRENCY??"ARS"} error={servicesError?"No se pudo cargar el catálogo de servicios.":undefined}/>;
}
