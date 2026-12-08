import { redirect } from "next/navigation";
import { signOut } from "@/app/auth/actions";
import { businessConfig } from "@/config/business";
import { resolveEnabledModules } from "@/lib/config/resolve-modules";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims?.sub) redirect("/login");

  const modules = resolveEnabledModules();
  const { data: isPlatformAdmin } = await supabase.rpc("is_platform_admin");

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 py-12">
      <header className="flex flex-wrap items-start justify-between gap-6 border-b border-slate-200 pb-8">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-blue-700">Panel administrativo</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">{businessConfig.business.name}</h1>
          <p className="mt-2 max-w-2xl text-slate-600">{businessConfig.business.description}</p>
        </div>
        <form action={signOut}>
          <button className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-white">
            Cerrar sesión
          </button>
        </form>
      </header>

      <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Rubro</p>
          <p className="mt-2 font-semibold">{businessConfig.business.industry}</p>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">País / moneda</p>
          <p className="mt-2 font-semibold">{businessConfig.business.country} · {businessConfig.locale.currency}</p>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Zona horaria</p>
          <p className="mt-2 break-all font-semibold">{businessConfig.locale.timezone}</p>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Módulos seleccionados</p>
          <p className="mt-2 font-semibold">{modules.length}</p>
        </article>
      </section>

      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">Módulos de esta aplicación</h2>
            <p className="mt-1 text-sm text-slate-500">La navegación y las capacidades se derivan de la configuración del negocio.</p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            Configuración v{businessConfig.schemaVersion}
          </span>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {modules.map((module) => (
            <article key={module.id} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-semibold">{module.name}</h3>
                <span className={module.implemented
                  ? "rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700"
                  : "rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700"}>
                  {module.implemented ? "Disponible" : "En catálogo"}
                </span>
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-600">{module.description}</p>
              {module.route ? (
                <p className="mt-3 text-xs text-slate-500">Ruta asociada: {module.route}</p>
              ) : null}
            </article>
          ))}
        </div>
      </section>

      <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold text-slate-900">Accesos rápidos</h2>
        <p className="mt-2 text-sm text-slate-600">Administrá los datos principales de tu negocio.</p>
        <div className="mt-4 flex flex-wrap gap-3"><a href="/dashboard/customers" className="inline-flex rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">Gestionar clientes</a>{isPlatformAdmin ? <a href="/superadmin" className="inline-flex rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">Administración global</a> : null}<a href="/portal/profile" className="inline-flex rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">Mi perfil de cliente</a></div>
      </section>

      <section className="mt-10 rounded-2xl border border-blue-100 bg-blue-50/70 p-5">
        <h2 className="font-semibold text-slate-900">Motor de configuración activo</h2>
        <p className="mt-2 text-sm leading-6 text-slate-700">
          Identidad, localización, actores y módulos se validan al compilar. Los módulos marcados como
          “En catálogo” todavía requieren implementación antes de ofrecerse como funciones operativas.
        </p>
      </section>
    </main>
  );
}
