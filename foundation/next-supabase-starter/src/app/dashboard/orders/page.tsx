import { redirect } from "next/navigation";
import { hasOrganizationPermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { OrdersManager } from "./orders-manager";

type SearchParams = Promise<{ org?: string; status?: string }>;

export default async function OrdersPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) redirect("/login");

  const { data: isPlatformAdmin } = await supabase.rpc("is_platform_admin");
  const { data: memberships } = await supabase.from("organization_members")
    .select("organization_id").eq("user_id", auth.user.id);
  const organizationIds = (memberships ?? []).map((item) => item.organization_id);
  const orgQuery = supabase.from("organizations").select("id,name").order("created_at");
  const { data: organizationRows } = isPlatformAdmin
    ? await orgQuery
    : await orgQuery.in("id", organizationIds);
  const organizations = organizationRows ?? [];

  if (!organizations.length) {
    return <main className="mx-auto max-w-6xl px-6 py-12"><h1 className="text-3xl font-semibold">Pedidos</h1><p className="mt-3 text-slate-600">No tenés organizaciones disponibles.</p></main>;
  }

  const organization = organizations.find((item) => item.id === params.org) ?? organizations[0];
  const canRead = await hasOrganizationPermission(organization.id, "orders.read");
  if (!canRead) {
    return <main className="mx-auto max-w-6xl px-6 py-12"><h1 className="text-3xl font-semibold">Pedidos</h1><p className="mt-3 text-slate-600">No tenés permisos para consultar pedidos.</p></main>;
  }
  const canCreate = await hasOrganizationPermission(organization.id, "orders.create");
  const canUpdate = await hasOrganizationPermission(organization.id, "orders.update");
  const canReadSales = await hasOrganizationPermission(organization.id, "sales.read");
  const status = ["pending","confirmed","processing","ready","completed","cancelled"].includes(params.status ?? "") ? params.status! : "";

  const [{ data: orderRows, error }, { data: customers }, { data: productRows }, { data: variantRows }] = await Promise.all([
    (() => {
      let query = supabase.from("orders")
        .select("id,order_number,customer_name,customer_email,status,payment_status,fulfillment_type,total,currency,created_at,notes")
        .eq("organization_id", organization.id).order("created_at", { ascending: false }).limit(100);
      if (status) query = query.eq("status", status);
      return query;
    })(),
    supabase.from("customers")
      .select("id,customer_type,first_name,last_name,company_name,email")
      .eq("organization_id", organization.id).eq("status", "active").is("archived_at", null)
      .order("created_at", { ascending: false }).limit(500),
    supabase.from("products")
      .select("id,name,sku,price,tax_rate,discount_rate")
      .eq("organization_id", organization.id).eq("status", "active").is("archived_at", null)
      .order("name").limit(500),
    supabase.from("product_variants")
      .select("id,product_id,name,sku,price_override,stock_quantity")
      .eq("organization_id", organization.id).eq("is_active", true).order("name").limit(1000),
  ]);

  const orderIds = (orderRows ?? []).map((order) => order.id);
  const { data: saleLinks } = canReadSales
    ? await supabase.from("sales").select("order_id").eq("organization_id", organization.id).not("order_id", "is", null)
    : { data: [] };
  const saleOrderIds = new Set((saleLinks ?? []).map((sale) => sale.order_id).filter(Boolean));
  const { data: itemRows } = orderIds.length
    ? await supabase.from("order_items")
      .select("id,order_id,product_name,variant_name,sku,quantity,unit_price,line_total")
      .eq("organization_id", organization.id).in("order_id", orderIds)
    : { data: [] };

  type OrderItemRow = { id: string; order_id: string; product_name: string; variant_name: string | null; sku: string | null; quantity: number; unit_price: number; line_total: number };
  const itemsByOrder = new Map<string, OrderItemRow[]>();
  for (const item of itemRows ?? []) {
    const current = itemsByOrder.get(item.order_id) ?? [];
    current.push(item);
    itemsByOrder.set(item.order_id, current);
  }

  const orderData = (orderRows ?? []).map((order) => ({
    ...order,
    items: itemsByOrder.get(order.id) ?? [],
    hasSale: saleOrderIds.has(order.id),
  }));
  const customerOptions = (customers ?? []).map((customer) => ({
    id: customer.id,
    name: customer.customer_type === "company"
      ? customer.company_name ?? "Empresa"
      : [customer.first_name, customer.last_name].filter(Boolean).join(" "),
    email: customer.email ?? "",
  }));

  return <OrdersManager
    organization={organization}
    organizations={organizations}
    orders={orderData}
    customers={customerOptions}
    products={productRows ?? []}
    variants={variantRows ?? []}
    canCreate={canCreate}
    canUpdate={canUpdate}
    canReadSales={canReadSales}
    status={status}
    currency={process.env.NEXT_PUBLIC_DEFAULT_CURRENCY ?? "ARS"}
    error={error ? "No se pudieron cargar los pedidos." : undefined}
  />;
}
