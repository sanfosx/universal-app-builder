import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hasOrganizationPermission } from "@/lib/auth/permissions";
import { CustomersManager } from "./customers-manager";

const PAGE_SIZE = 10;
type SearchParams = Promise<{ org?: string; q?: string; status?: string; page?: string }>;

export default async function CustomersPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) redirect("/login");

  const { data: isPlatformAdmin } = await supabase.rpc("is_platform_admin");
  const { data: memberships } = await supabase.from("organization_members").select("organization_id").eq("user_id", auth.user.id);
  const organizationIds = (memberships ?? []).map((membership) => membership.organization_id);
  const orgQuery = supabase.from("organizations").select("id, name").order("created_at", { ascending: true });
  const { data: organizationsData } = isPlatformAdmin ? await orgQuery : await orgQuery.in("id", organizationIds);
  const organizations = organizationsData ?? [];
  if (!organizations.length) return <main className="mx-auto max-w-6xl px-6 py-12"><h1 className="text-3xl font-semibold">Clientes</h1><p className="mt-3 text-slate-600">No tenés organizaciones disponibles.</p></main>;

  const organization = organizations.find((item) => item.id === params.org) ?? organizations[0];
  const canRead = await hasOrganizationPermission(organization.id, "customers.read");
  const canCreate = await hasOrganizationPermission(organization.id, "customers.create");
  const canUpdate = await hasOrganizationPermission(organization.id, "customers.update");
  const page = Math.max(1, Math.min(10000, Number.parseInt(params.page ?? "1", 10) || 1));
  const query = (params.q ?? "").trim().slice(0, 80).replace(/[(),\\]/g, " ");
  const status = ["active", "inactive", "lead"].includes(params.status ?? "") ? params.status! : "";

  if (!canRead) {
    const { data: ownRows } = await supabase.from("customers").select("id, customer_type, first_name, last_name, company_name, email, phone, status, created_at").eq("organization_id", organization.id).eq("linked_user_id", auth.user.id).is("archived_at", null);
    return <main className="mx-auto max-w-4xl px-6 py-10"><h1 className="text-3xl font-semibold">Mis datos</h1><p className="mt-2 text-slate-600">Tu ficha de cliente vinculada a {organization.name}.</p>{(ownRows ?? []).map((row) => <article key={row.id} className="mt-5 rounded-xl border border-slate-200 p-5"><p className="font-medium">{row.customer_type === "company" ? row.company_name : [row.first_name, row.last_name].filter(Boolean).join(" ")}</p><p className="mt-2 text-sm text-slate-600">{row.email} · {row.phone}</p></article>)}</main>;
  }

  let request = supabase.from("customers").select("id, customer_type, first_name, last_name, company_name, email, phone, status, created_at", { count: "exact" }).eq("organization_id", organization.id).is("archived_at", null).order("created_at", { ascending: false });
  if (status) request = request.eq("status", status);
  if (query) request = request.or(`first_name.ilike.%${query}%,last_name.ilike.%${query}%,company_name.ilike.%${query}%,email.ilike.%${query}%,phone.ilike.%${query}%`);
  const { data, count, error } = await request.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  const searchState = new URLSearchParams({ org: organization.id, q: params.q ?? "", status, page: String(page) }).toString();
  return <CustomersManager customers={data ?? []} organizations={organizations} organizationId={organization.id} total={count ?? 0} page={page} pageSize={PAGE_SIZE} query={params.q ?? ""} status={status} canCreate={canCreate} canUpdate={canUpdate} searchState={searchState} error={error ? "No se pudo cargar el directorio." : undefined} />;
}
