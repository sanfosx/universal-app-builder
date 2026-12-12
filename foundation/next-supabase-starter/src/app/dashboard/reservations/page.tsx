import { redirect } from "next/navigation";
import { hasOrganizationPermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { ReservationsManager } from "./reservations-manager";

type SearchParams = Promise<{ org?: string; status?: string; date?: string }>;

export default async function ReservationsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: auth, error } = await supabase.auth.getUser();
  if (error || !auth.user) redirect("/login");

  const { data: isPlatformAdmin } = await supabase.rpc("is_platform_admin");
  const { data: memberships } = await supabase.from("organization_members").select("organization_id").eq("user_id", auth.user.id);
  const ids = (memberships ?? []).map((m) => m.organization_id);
  const orgQuery = supabase.from("organizations").select("id,name,slug").order("created_at");
  const { data: orgData } = isPlatformAdmin ? await orgQuery : await orgQuery.in("id", ids);
  const organizations = orgData ?? [];
  if (!organizations.length) return <main className="mx-auto max-w-5xl px-6 py-12"><h1 className="text-3xl font-semibold">Reservas y turnos</h1><p className="mt-3 text-slate-600">No tenés organizaciones disponibles.</p></main>;

  const organization = organizations.find((o) => o.id === params.org) ?? organizations[0];
  const canRead = await hasOrganizationPermission(organization.id, "reservations.read");
  if (!canRead) return <main className="mx-auto max-w-5xl px-6 py-12"><h1 className="text-3xl font-semibold">Reservas</h1><p className="mt-2 text-slate-600">No tenés permisos para consultar reservas.</p></main>;
  const canUpdate = await hasOrganizationPermission(organization.id, "reservations.update");
  const canManageAvailability = await hasOrganizationPermission(organization.id, "availability.manage");

  const [{ data: reservations, error: reservationError }, { data: resources }, { data: rules }, { data: exceptions }, { data: audit }] = await Promise.all([
    (() => {
      let q = supabase.from("reservations").select("id,service_name,guest_name,guest_email,guest_phone,starts_at,ends_at,status,price,currency,resource_id,created_at")
        .eq("organization_id", organization.id).order("starts_at", { ascending: false }).limit(100);
      if (params.status && ["pending","confirmed","cancelled","completed","no_show"].includes(params.status)) q = q.eq("status", params.status);
      if (params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)) q = q.gte("starts_at", params.date + "T00:00:00").lt("starts_at", params.date + "T23:59:59");
      return q;
    })(),
    supabase.from("booking_resources").select("id,name,resource_type,capacity,is_active,is_public").eq("organization_id", organization.id).order("name"),
    supabase.from("booking_availability_rules").select("id,resource_id,weekday,starts_at,ends_at,timezone,slot_interval_minutes,is_active").eq("organization_id", organization.id).eq("is_active", true).order("weekday").order("starts_at"),
    supabase.from("booking_availability_exceptions").select("id,resource_id,exception_date,starts_at,ends_at,is_available,reason").eq("organization_id", organization.id).gte("exception_date", new Date().toISOString().slice(0,10)).order("exception_date").limit(50),
    supabase.from("reservation_audit_log").select("id,reservation_id,actor_type,action,old_values,new_values,created_at").eq("organization_id", organization.id).order("created_at", { ascending: false }).limit(30),
  ]);

  return <ReservationsManager organization={organization} organizations={organizations} reservations={reservations ?? []}
    resources={resources ?? []} rules={rules ?? []} exceptions={exceptions ?? []} audit={audit ?? []}
    canUpdate={canUpdate} canManageAvailability={canManageAvailability} status={params.status ?? ""}
    date={params.date ?? ""} currency={process.env.NEXT_PUBLIC_DEFAULT_CURRENCY ?? "ARS"}
    error={reservationError ? "No se pudieron cargar las reservas." : undefined} />;
}
