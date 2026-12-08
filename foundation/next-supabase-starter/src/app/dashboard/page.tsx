import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims?.sub) redirect("/login");

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6 py-16">
      <p className="text-sm font-semibold uppercase tracking-wider text-blue-700">Área privada</p>
      <h1 className="mt-3 text-4xl font-semibold">Dashboard inicial</h1>
      <p className="mt-4 text-slate-600">Sesión verificada. El contenido y los módulos administrativos se agregan por aplicación.</p>
      <form action={signOut} className="mt-8">
        <button className="rounded-lg border border-slate-300 px-4 py-2 font-medium">Cerrar sesión</button>
      </form>
    </main>
  );
}
