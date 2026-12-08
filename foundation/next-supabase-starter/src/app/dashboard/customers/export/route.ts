import { createClient } from "@/lib/supabase/server";
import { hasOrganizationPermission } from "@/lib/auth/permissions";

const PAGE_SIZE = 1000;
const MAX_ROWS = 20000;

function csvCell(value: unknown): string {
  let text = value == null ? "" : String(value);
  // Prevent spreadsheet formula injection when opening CSV files.
  if (/^[\s]*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const organizationId = url.searchParams.get("organizationId") ?? "";
  const query = (url.searchParams.get("q") ?? "").trim().slice(0, 80).replace(/[(),\\]/g, " ");
  const status = ["active", "inactive", "lead"].includes(url.searchParams.get("status") ?? "")
    ? url.searchParams.get("status")!
    : "";

  if (!/^[0-9a-f-]{36}$/i.test(organizationId)) {
    return new Response("Organización inválida.", { status: 400 });
  }

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return new Response("No autenticado.", { status: 401 });
  if (!(await hasOrganizationPermission(organizationId, "customers.read"))) {
    return new Response("No autorizado.", { status: 403 });
  }

  const rows: Array<Record<string, unknown>> = [];
  for (let from = 0; from < MAX_ROWS; from += PAGE_SIZE) {
    let requestQuery = supabase.from("customers")
      .select("customer_type, first_name, last_name, company_name, email, phone, tax_id, address, status, notes, created_at")
      .eq("organization_id", organizationId)
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .range(from, from + PAGE_SIZE - 1);
    if (status) requestQuery = requestQuery.eq("status", status);
    if (query) requestQuery = requestQuery.or(`first_name.ilike.%${query}%,last_name.ilike.%${query}%,company_name.ilike.%${query}%,email.ilike.%${query}%,phone.ilike.%${query}%`);
    const { data, error } = await requestQuery;
    if (error) return new Response("No se pudo exportar el directorio.", { status: 500 });
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) break;
  }

  const headers = ["Tipo", "Nombre", "Apellido", "Razón social", "Email", "Teléfono", "Identificación fiscal", "Dirección", "Estado", "Notas", "Fecha de alta"];
  const lines = [
    headers.map(csvCell).join(","),
    ...rows.map((row) => [
      row.customer_type, row.first_name, row.last_name, row.company_name, row.email,
      row.phone, row.tax_id, row.address, row.status, row.notes, row.created_at,
    ].map(csvCell).join(",")),
  ];
  const csv = "\uFEFF" + lines.join("\r\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="clientes-${organizationId}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
