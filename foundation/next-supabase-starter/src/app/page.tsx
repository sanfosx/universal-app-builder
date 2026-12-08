import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-20">
      <p className="mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-blue-700">Universal App Foundation</p>
      <h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-6xl">
        Una base sólida para construir aplicaciones de negocio.
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600">
        Next.js App Router, Supabase Auth con sesiones SSR, PostgreSQL y políticas RLS.
        Personaliza los módulos, la identidad visual y las reglas para cada negocio.
      </p>
      <div className="mt-9 flex flex-wrap gap-3">
        <Link className="rounded-xl bg-blue-700 px-5 py-3 font-medium text-white hover:bg-blue-800" href="/login">
          Iniciar sesión
        </Link>
        <a className="rounded-xl border border-slate-300 px-5 py-3 font-medium hover:bg-white" href="/api/health">
          Verificar API
        </a>
      </div>
      <p className="mt-16 text-sm text-slate-500">Foundation v0.1.0 · Configuración independiente por aplicación.</p>
    </main>
  );
}
