import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { archiveCustomer, createCustomer, updateCustomer } from "./actions";

type CustomerRow = {
  id: string;
  customer_type: "individual" | "company";
  first_name: string | null;
  last_name: string | null;
  company_name: string | null;
  email: string | null;
  phone: string | null;
  status: "active" | "inactive" | "lead";
  created_at: string;
};

export default async function CustomersPage() {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) redirect("/login");

  const { data: memberships } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", authData.user.id);

  const organizationIds = (memberships ?? []).map((item) => item.organization_id);
  if (organizationIds.length === 0) {
    return (
      <main className="mx-auto max-w-6xl px-6 py-12">
        <h1 className="text-3xl font-semibold">Clientes</h1>
        <p className="mt-3 text-slate-600">Tu usuario todavía no pertenece a una organización.</p>
      </main>
    );
  }

  const { data: organizations } = await supabase
    .from("organizations")
    .select("id, name")
    .in("id", organizationIds)
    .order("created_at", { ascending: true });

  const organization = organizations?.[0];
  if (!organization) {
    return (
      <main className="mx-auto max-w-6xl px-6 py-12">
        <h1 className="text-3xl font-semibold">Clientes</h1>
        <p className="mt-3 text-slate-600">No hay una organización disponible para este usuario.</p>
      </main>
    );
  }

  const { data: customerData, error } = await supabase
    .from("customers")
    .select("id, customer_type, first_name, last_name, company_name, email, phone, status, created_at")
    .eq("organization_id", organization.id)
    .is("archived_at", null)
    .order("created_at", { ascending: false });

  const customers = (customerData ?? []) as CustomerRow[];

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <a href="/dashboard" className="text-sm font-medium text-blue-700 hover:underline">← Panel</a>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">Clientes</h1>
          <p className="mt-2 text-slate-600">{organization.name} · Directorio de clientes</p>
        </div>
        <p className="text-sm text-slate-500">{customers.length} registros</p>
      </header>

      <section className="mb-10 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold">Agregar cliente</h2>
        <form action={createCustomer} className="mt-5 grid gap-4 md:grid-cols-2">
          <input type="hidden" name="organizationId" value={organization.id} />
          <label className="grid gap-1 text-sm font-medium">
            Tipo
            <select name="customerType" className="rounded-lg border border-slate-300 px-3 py-2">
              <option value="individual">Persona</option>
              <option value="company">Empresa</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Nombre
            <input name="firstName" maxLength={80} className="rounded-lg border border-slate-300 px-3 py-2" placeholder="Nombre (persona)" />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Apellido
            <input name="lastName" maxLength={80} className="rounded-lg border border-slate-300 px-3 py-2" placeholder="Apellido (persona)" />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Razón social
            <input name="companyName" maxLength={160} className="rounded-lg border border-slate-300 px-3 py-2" placeholder="Nombre (empresa)" />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Email
            <input name="email" type="email" maxLength={254} className="rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Teléfono
            <input name="phone" maxLength={40} className="rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            CUIT / Identificación fiscal
            <input name="taxId" maxLength={40} className="rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Dirección
            <input name="address" maxLength={300} className="rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="grid gap-1 text-sm font-medium md:col-span-2">
            Notas internas
            <textarea name="notes" maxLength={2000} rows={3} className="rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <div className="md:col-span-2">
            <button className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800">
              Guardar cliente
            </button>
          </div>
        </form>
      </section>

      <section>
        <h2 className="mb-4 text-lg font-semibold">Directorio</h2>
        {error ? (
          <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">No se pudo cargar el directorio.</p>
        ) : customers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center">
            <h3 className="font-semibold">Todavía no hay clientes</h3>
            <p className="mt-2 text-sm text-slate-500">Los nuevos registros aparecerán en este listado.</p>
          </div>
        ) : (
          <div className="grid gap-4">
            {customers.map((customer) => (
              <article key={customer.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">
                      {customer.customer_type === "company"
                        ? customer.company_name
                        : [customer.first_name, customer.last_name].filter(Boolean).join(" ")}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">Alta: {new Date(customer.created_at).toLocaleDateString("es-AR")}</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                    {customer.status === "active" ? "Activo" : customer.status === "lead" ? "Prospecto" : "Inactivo"}
                  </span>
                </div>
                <form action={updateCustomer} className="grid gap-3 md:grid-cols-2">
                  <input type="hidden" name="organizationId" value={organization.id} />
                  <input type="hidden" name="customerId" value={customer.id} />
                  <input name="firstName" defaultValue={customer.first_name ?? ""} placeholder="Nombre" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                  <input name="lastName" defaultValue={customer.last_name ?? ""} placeholder="Apellido" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                  <input name="companyName" defaultValue={customer.company_name ?? ""} placeholder="Razón social" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                  <input name="email" type="email" defaultValue={customer.email ?? ""} placeholder="Email" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                  <input name="phone" defaultValue={customer.phone ?? ""} placeholder="Teléfono" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                  <select name="status" defaultValue={customer.status} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                    <option value="active">Activo</option>
                    <option value="inactive">Inactivo</option>
                    <option value="lead">Prospecto</option>
                  </select>
                  <div className="flex flex-wrap gap-2 md:col-span-2">
                    <button className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50">Actualizar</button>
                  </div>
                </form>
                <form action={archiveCustomer} className="mt-2">
                  <input type="hidden" name="organizationId" value={organization.id} />
                  <input type="hidden" name="customerId" value={customer.id} />
                  <button className="text-sm font-medium text-red-700 hover:underline">Archivar cliente</button>
                </form>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
