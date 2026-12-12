import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { hasOrganizationPermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { PaymentsManager } from "./payments-manager";

type SearchParams = Promise<{ org?: string; sale?: string }>;
type SaleRow = { id: string; sale_number: string; customer_name: string; status: string; total: number; currency: string; issued_at: string };
type SummaryRow = { sale_id: string; net_paid: number; balance_due: number; payment_status: string };
type PaymentRow = { id: string; sale_id: string; direction: string; method: string; status: string; provider_reference: string | null; amount: number; currency: string; note: string | null; created_at: string };

export default async function PaymentsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) redirect("/login");

  const { data: isPlatformAdmin } = await supabase.rpc("is_platform_admin");
  const { data: memberships } = await supabase.from("organization_members").select("organization_id").eq("user_id",auth.user.id);
  const ids = (memberships ?? []).map((item)=>item.organization_id);
  const orgQuery = supabase.from("organizations").select("id,name").order("created_at");
  const { data: orgRows } = isPlatformAdmin ? await orgQuery : await orgQuery.in("id",ids);
  const organizations = orgRows ?? [];
  if (!organizations.length) return <main className="mx-auto max-w-6xl px-6 py-12"><h1 className="text-3xl font-semibold">Pagos</h1><p className="mt-3 text-slate-600">No tenés organizaciones disponibles.</p></main>;

  const organization = organizations.find((item)=>item.id===params.org) ?? organizations[0];
  const canRead = await hasOrganizationPermission(organization.id,"payments.read") || await hasOrganizationPermission(organization.id,"sales.read");
  if (!canRead) return <main className="mx-auto max-w-6xl px-6 py-12"><h1 className="text-3xl font-semibold">Pagos</h1><p className="mt-3 text-slate-600">No tenés permisos para consultar pagos.</p></main>;
  const canCreate = await hasOrganizationPermission(organization.id,"payments.create");
  const canUpdate = await hasOrganizationPermission(organization.id,"payments.update");

  const [{data:saleRows},{data:summaryRows},{data:paymentRows,error}] = await Promise.all([
    supabase.from("sales").select("id,sale_number,customer_name,status,total,currency,issued_at")
      .eq("organization_id",organization.id).order("issued_at",{ascending:false}).limit(100),
    supabase.from("sale_payment_summary").select("sale_id,net_paid,balance_due,payment_status").eq("organization_id",organization.id),
    supabase.from("payment_transactions").select("id,sale_id,direction,method,status,provider_reference,amount,currency,note,created_at")
      .eq("organization_id",organization.id).order("created_at",{ascending:false}).limit(200),
  ]);
  const sales = (saleRows ?? []) as SaleRow[];
  const summaries = (summaryRows ?? []) as SummaryRow[];
  const payments = (paymentRows ?? []) as PaymentRow[];
  const summaryBySale = new Map(summaries.map((row)=>[row.sale_id,row]));
  const salesData = sales.map((sale)=>({ ...sale, summary: summaryBySale.get(sale.id) ?? {net_paid:0,balance_due:sale.total,payment_status:"unpaid"}, idempotencyKey:randomUUID() }));
  const activeSales = salesData.filter((sale)=>sale.status==="issued");
  const saleFilter = activeSales.some((sale)=>sale.id===params.sale) ? params.sale! : "";
  const filteredSales = saleFilter ? activeSales.filter((sale)=>sale.id===saleFilter) : activeSales;
  const salesById = new Map(sales.map((sale)=>[sale.id,sale]));

  return <PaymentsManager organization={organization} organizations={organizations} sales={filteredSales}
    payments={payments.map((payment)=>({...payment,saleNumber:salesById.get(payment.sale_id)?.sale_number ?? "Venta"}))}
    canCreate={canCreate} canUpdate={canUpdate} currency={process.env.NEXT_PUBLIC_DEFAULT_CURRENCY ?? "ARS"}
    error={error ? "No se pudieron cargar los movimientos de pago." : undefined}/>;
}
