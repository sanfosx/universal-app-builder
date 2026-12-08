import { signIn, signUp } from "@/app/auth/actions";
import Link from "next/link";

type LoginPageProps = {
  searchParams: Promise<{ error?: string; checkEmail?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-16">
      <Link href="/" className="mb-8 text-sm text-blue-700">← Inicio</Link>
      <h1 className="text-3xl font-semibold tracking-tight">Acceso a tu cuenta</h1>
      <p className="mt-2 text-sm text-slate-600">Autenticación gestionada por Supabase Auth.</p>

      {params.checkEmail && <p className="mt-5 rounded-lg bg-blue-50 p-3 text-sm text-blue-900">Revisá tu correo para confirmar el registro.</p>}
      {params.error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-800">No se pudo completar la operación. Revisá los datos e intentá nuevamente.</p>}

      <form className="mt-8 grid gap-4">
        <label className="grid gap-2 text-sm font-medium">
          Correo electrónico
          <input required name="email" type="email" autoComplete="email" className="rounded-lg border border-slate-300 bg-white px-3 py-3" />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Contraseña
          <input required name="password" type="password" minLength={8} autoComplete="current-password" className="rounded-lg border border-slate-300 bg-white px-3 py-3" />
        </label>
        <button formAction={signIn} className="rounded-lg bg-blue-700 px-4 py-3 font-medium text-white hover:bg-blue-800">Iniciar sesión</button>
        <button formAction={signUp} className="rounded-lg border border-slate-300 px-4 py-3 font-medium hover:bg-white">Crear cuenta</button>
      </form>
    </main>
  );
}
