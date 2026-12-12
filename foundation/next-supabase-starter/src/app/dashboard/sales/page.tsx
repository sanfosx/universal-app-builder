import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { hasOrganizationPermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { SalesManager } from "./sales-manager";

type SearchParams = Promise<{ org?: string }>;
type SaleRow = {
  id: string; sale_number: string; order_id: string | null; customer_name: string;
  customer_email: string | null; status: string; total: number; currency: string;
  issued_at: string; void_reason: string | null;
};
type SummaryRow = { sale_id: string; net_paid: number; balance_due: number; payment_status: string };

export default async function SalesPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) redirect("/login");

  const { data: isPlatformAdmin } = await supabase.rpc("is_platform_admin");
  const { data: memberships } = await supabase.from("organization_members")
    .select("organization_id").eq("user_id", auth.user.id);
  const ids = (memberships ?? []).map((item) => item.organization_id);
  const orgQuery = supabase.from("organizations").select("id,name").order("created_at");
  const { data: orgRows } = isPlatformAdmin ? await orgQuery : await orgQuery.in("id", ids);
  const organizations = orgRows ?? [];
  if (!organizations.length) return <main className="mx-auto max-w-6xl px-6 py-12"><h1 className="text-3xl font-semibold">Ventas</h1><p className="mt-3 text-slate-600">No tenés organizaciones disponibles.</p></main>;

  const organization = organizations.find((item) => item.id === params.org) ?? organizations[0];
  const canRead = await hasOrganizationPermission(organization.id, "sales.read");
  if (!canRead) return <main className="mx-auto max-w-6xl px-6 py-12"><h1 className="text-3xl font-semibold">Ventas</h1><p className="mt-3 text-slate-600">No tenés permisos para consultar ventas.</p></main>;
  const canIssue = await hasOrganizationPermission(organization.id, "sales.create");
  const canVoid = await hasOrganizationPermission(organization.id, "sales.update");

  const [{ data: saleRows, error }, { data: orderRows }, { data: summaryRows }] = await Promise.all([
    supabase.from("sales").select("id,sale_number,order_id,customer_name,customer_email,status,total,currency,issued_at,void_reason")
      .eq("organization_id", organization.id).order("issued_at", { ascending: false }).limit(100),
    supabase.from("orders").select("id,order_number,customer_name,status,total,currency,created_at")
      .eq("organization_id", organization.id).in("status", ["confirmed","processing","ready","completed"])
      .order("created_at", { ascending: false }).limit(100),
    supabase.from("sale_payment_summary").select("sale_id,net_paid,balance_due,payment_status")
      .eq("organization_id", organization.id),
  ]);
  const sales = (saleRows ?? []) as SaleRow[];
  const summaries = (summaryRows ?? []) as SummaryRow[];
  const summaryBySale = new Map(summaries.map((row) => [row.sale_id, row]));
  const soldOrderIds = new Set(sales.map((sale) => sale.order_id).filter(Boolean));
  const eligibleOrders = (orderRows ?? []).filter((order) => !soldOrderIds.has(order.id));

  return <SalesManager
    organization={organization}
    organizations={organizations}
    sales={sales.map((sale) => ({ ...sale, summary: summaryBySale.get(sale.id) ?? { net_paid: 0, balance_due: sale.total, payment_status: "unpaid" } }))}
    orders={eligibleOrders}
    canIssue={canIssue}
    canVoid={canVoid}
    canRead={canRead}
    currency={process.env.NEXT_PUBLIC_DEFAULT_CURRENCY ?? "ARS"}
    idempotencyKey={randomUUID()}
    error={error ? "No se pudieron cargar las ventas." : undefined}
  />;
}
