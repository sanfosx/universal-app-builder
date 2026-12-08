import Link from "next/link";
import { businessConfig } from "@/config/business";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-20">
      <p className="mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-blue-700">
        {businessConfig.business.name}
      </p>
      <h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-6xl">
        Una aplicación configurada para cada negocio.
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600">
        {businessConfig.business.description} La estructura, los módulos y las reglas se definen
        mediante una configuración validada y específica para esta aplicación.
      </p>
      <div className="mt-9 flex flex-wrap gap-3">
        <Link className="rounded-xl bg-blue-700 px-5 py-3 font-medium text-white hover:bg-blue-800" href="/login">
          Iniciar sesión
        </Link>
        <a className="rounded-xl border border-slate-300 px-5 py-3 font-medium hover:bg-white" href="/api/health">
          Verificar API
        </a>
      </div>
      <p className="mt-16 text-sm text-slate-500">
        {businessConfig.business.industry} · {businessConfig.locale.language} · {businessConfig.locale.currency}
      </p>
    </main>
  );
}
