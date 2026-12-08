"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { archiveCustomer, createCustomer, updateCustomer } from "./actions";

type Customer = {
  id: string; customer_type: "individual" | "company"; first_name: string | null;
  last_name: string | null; company_name: string | null; email: string | null;
  phone: string | null; status: "active" | "inactive" | "lead"; created_at: string;
};
type Organization = { id: string; name: string };

export function CustomersManager({
  customers, organizations, organizationId, total, page, pageSize, query, status,
  canCreate, canUpdate, error, searchState,
}: {
  customers: Customer[]; organizations: Organization[]; organizationId: string;
  total: number; page: number; pageSize: number; query: string; status: string;
  canCreate: boolean; canUpdate: boolean; error?: string; searchState: string;
}) {
  const router = useRouter();

  const [term, setTerm] = useState(query);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const visibleRange = useMemo(() => ({
    from: total === 0 ? 0 : (page - 1) * pageSize + 1,
    to: Math.min(page * pageSize, total),
  }), [page, pageSize, total]);

  function navigate(next: Record<string, string>) {
    const params = new URLSearchParams(searchState);
    for (const [key, value] of Object.entries(next)) {
      if (value) params.set(key, value); else params.delete(key);
    }
    if ("q" in next || "status" in next || "org" in next) params.delete("page");
    router.push(`/dashboard/customers?${params.toString()}`);
  }

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <a href="/dashboard" className="text-sm font-medium text-blue-700 hover:underline">← Panel</a>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">Clientes</h1>
          <p className="mt-2 text-slate-600">Directorio y gestión de clientes</p>
        </div>
        <p className="text-sm text-slate-500">{total} registros</p>
      </header>

      {organizations.length > 1 && (
        <label className="mb-6 grid max-w-sm gap-1 text-sm font-medium">
          Organización
          <select value={organizationId} onChange={(event) => navigate({ org: event.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2">
            {organizations.map((org) => <option key={org.id} value={org.id}>{org.name}</option>)}
          </select>
        </label>
      )}

      {canCreate && <section className="mb-10 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold">Agregar cliente</h2>
        <form action={createCustomer} className="mt-5 grid gap-4 md:grid-cols-2">
          <input type="hidden" name="organizationId" value={organizationId} />
          <label className="grid gap-1 text-sm font-medium">Tipo
            <select name="customerType" className="rounded-lg border border-slate-300 px-3 py-2"><option value="individual">Persona</option><option value="company">Empresa</option></select>
          </label>
          <label className="grid gap-1 text-sm font-medium">Nombre<input name="firstName" maxLength={80} className="rounded-lg border border-slate-300 px-3 py-2" /></label>
          <label className="grid gap-1 text-sm font-medium">Apellido<input name="lastName" maxLength={80} className="rounded-lg border border-slate-300 px-3 py-2" /></label>
          <label className="grid gap-1 text-sm font-medium">Razón social<input name="companyName" maxLength={160} className="rounded-lg border border-slate-300 px-3 py-2" /></label>
          <label className="grid gap-1 text-sm font-medium">Email<input name="email" type="email" maxLength={254} className="rounded-lg border border-slate-300 px-3 py-2" /></label>
          <label className="grid gap-1 text-sm font-medium">Teléfono<input name="phone" maxLength={40} className="rounded-lg border border-slate-300 px-3 py-2" /></label>
          <label className="grid gap-1 text-sm font-medium">CUIT / Identificación fiscal<input name="taxId" maxLength={40} className="rounded-lg border border-slate-300 px-3 py-2" /></label>
          <label className="grid gap-1 text-sm font-medium">Dirección<input name="address" maxLength={300} className="rounded-lg border border-slate-300 px-3 py-2" /></label>
          <label className="grid gap-1 text-sm font-medium md:col-span-2">Notas internas<textarea name="notes" maxLength={2000} rows={3} className="rounded-lg border border-slate-300 px-3 py-2" /></label>
          <div className="md:col-span-2"><button className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800">Guardar cliente</button></div>
        </form>
      </section>}

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="text-lg font-semibold">Directorio</h2><p className="text-sm text-slate-500">Mostrando {visibleRange.from}–{visibleRange.to} de {total}</p></div>
          <div className="flex flex-wrap gap-2">
            <input value={term} onChange={(event) => setTerm(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") navigate({ q: term }); }} placeholder="Buscar por nombre, email o teléfono" className="min-w-64 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <button onClick={() => navigate({ q: term })} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium">Buscar</button>
            <a href={`/dashboard/customers/export?organizationId=${organizationId}&q=${encodeURIComponent(query)}&status=${status}`} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50">Exportar CSV</a>
            <select value={status} onChange={(event) => navigate({ status: event.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="">Todos los estados</option><option value="active">Activos</option><option value="lead">Prospectos</option><option value="inactive">Inactivos</option>
            </select>
          </div>
        </div>
        {error ? <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p> : customers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center"><h3 className="font-semibold">No hay resultados</h3><p className="mt-2 text-sm text-slate-500">Probá cambiar los filtros o agregar un cliente.</p></div>
        ) : <div className="grid gap-4">
          {customers.map((customer) => <article key={customer.id} className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3"><div>
              <h3 className="font-semibold">{customer.customer_type === "company" ? customer.company_name : [customer.first_name, customer.last_name].filter(Boolean).join(" ")}</h3>
              <p className="mt-1 text-sm text-slate-500">{customer.email ?? "Sin email"} · {customer.phone ?? "Sin teléfono"}</p>
              <p className="mt-1 text-xs text-slate-500">Alta: {new Date(customer.created_at).toLocaleDateString("es-AR")}</p>
            </div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">{customer.status === "active" ? "Activo" : customer.status === "lead" ? "Prospecto" : "Inactivo"}</span></div>
            {canUpdate && <>
              <form action={updateCustomer} className="grid gap-3 md:grid-cols-2">
                <input type="hidden" name="organizationId" value={organizationId} /><input type="hidden" name="customerId" value={customer.id} />
                <input name="firstName" defaultValue={customer.first_name ?? ""} placeholder="Nombre" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <input name="lastName" defaultValue={customer.last_name ?? ""} placeholder="Apellido" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <input name="companyName" defaultValue={customer.company_name ?? ""} placeholder="Razón social" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <input name="email" type="email" defaultValue={customer.email ?? ""} placeholder="Email" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <input name="phone" defaultValue={customer.phone ?? ""} placeholder="Teléfono" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <select name="status" defaultValue={customer.status} className="rounded-lg border border-slate-300 px-3 py-2 text-sm"><option value="active">Activo</option><option value="inactive">Inactivo</option><option value="lead">Prospecto</option></select>
                <div className="md:col-span-2"><button className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50">Actualizar</button></div>
              </form>
              <form action={archiveCustomer} className="mt-2"><input type="hidden" name="organizationId" value={organizationId} /><input type="hidden" name="customerId" value={customer.id} /><button className="text-sm font-medium text-red-700 hover:underline">Archivar cliente</button></form>
            </>}
          </article>)}
        </div>}
        <nav className="mt-6 flex items-center justify-between"><button disabled={page <= 1} onClick={() => navigate({ page: String(page - 1) })} className="rounded-lg border border-slate-300 px-4 py-2 text-sm disabled:opacity-40">Anterior</button><span className="text-sm text-slate-500">Página {page} de {pages}</span><button disabled={page >= pages} onClick={() => navigate({ page: String(page + 1) })} className="rounded-lg border border-slate-300 px-4 py-2 text-sm disabled:opacity-40">Siguiente</button></nav>
      </section>
    </main>
  );
}
