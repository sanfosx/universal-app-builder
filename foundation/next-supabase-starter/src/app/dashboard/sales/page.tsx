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
type SaleItemRow = { id: string; sale_id: string; product_name: string; variant_name: string | null; quantity: number; line_total: number };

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
    supabase.from("orders").select("id,order_number,customer_name,status,payment_status,total,currency,created_at")
      .eq("organization_id", organization.id).in("status", ["confirmed","processing","ready","completed"])
      .order("created_at", { ascending: false }).limit(100),
    supabase.from("sale_payment_summary").select("sale_id,net_paid,balance_due,payment_status")
      .eq("organization_id", organization.id),
  ]);
  const sales = (saleRows ?? []) as SaleRow[];
  const saleIds = sales.map((sale) => sale.id);
  const [{ data: saleItemRows }, { data: pendingRows }] = await Promise.all([
    saleIds.length ? supabase.from("sale_items").select("id,sale_id,product_name,variant_name,quantity,line_total").in("sale_id", saleIds) : Promise.resolve({ data: [] }),
    saleIds.length ? supabase.from("payment_transactions").select("sale_id").in("sale_id", saleIds).eq("status", "pending") : Promise.resolve({ data: [] }),
  ]);
  const summaries = (summaryRows ?? []) as SummaryRow[];
  const items = (saleItemRows ?? []) as SaleItemRow[];
  const summaryBySale = new Map(summaries.map((row) => [row.sale_id, row]));
  const itemsBySale = new Map<string, SaleItemRow[]>();
  for (const item of items) {
    const current = itemsBySale.get(item.sale_id) ?? [];
    current.push(item);
    itemsBySale.set(item.sale_id, current);
  }
  const pendingCounts = new Map<string, number>();
  for (const row of pendingRows ?? []) pendingCounts.set(row.sale_id, (pendingCounts.get(row.sale_id) ?? 0) + 1);
  const soldOrderIds = new Set(sales.map((sale) => sale.order_id).filter(Boolean));
  const availableOrders = (orderRows ?? []).filter((order) => !soldOrderIds.has(order.id));
  const eligibleOrders = availableOrders.filter((order) => order.payment_status === "unpaid");
  const blockedOrders = availableOrders.length - eligibleOrders.length;

  return <SalesManager
    organization={organization}
    organizations={organizations}
    sales={sales.map((sale) => ({
      ...sale,
      items: itemsBySale.get(sale.id) ?? [],
      pendingPayments: pendingCounts.get(sale.id) ?? 0,
      summary: summaryBySale.get(sale.id) ?? { net_paid: 0, balance_due: sale.total, payment_status: "unpaid" },
    }))}
    orders={eligibleOrders}
    blockedOrders={blockedOrders}
    canIssue={canIssue}
    canVoid={canVoid}
    currency={process.env.NEXT_PUBLIC_DEFAULT_CURRENCY ?? "ARS"}
    error={error ? "No se pudieron cargar las ventas." : undefined}
  />;
}
