import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function SuperadminPage() {
  const supabase = await createClient();
  const { data: auth, error } = await supabase.auth.getUser();
  if (error || !auth.user) redirect("/login");
  const { data: isAdmin } = await supabase.rpc("is_platform_admin");
  if (!isAdmin) redirect("/dashboard");
  const { data: organizations } = await supabase.from("organizations").select("id, name, slug, created_at").order("created_at", { ascending: false });
  const { data: admins } = await supabase.from("platform_admins").select("user_id, created_at");
  return <main className="mx-auto max-w-6xl px-6 py-10"><a href="/dashboard" className="text-sm text-blue-700 hover:underline">← Panel</a><h1 className="mt-4 text-3xl font-semibold">Administración de plataforma</h1><p className="mt-2 text-slate-600">Vista global de organizaciones y administradores de Universal App Builder.</p><section className="mt-8"><h2 className="text-lg font-semibold">Organizaciones ({organizations?.length ?? 0})</h2><div className="mt-3 grid gap-3">{(organizations ?? []).map((org) => <article key={org.id} className="rounded-xl border border-slate-200 p-4"><p className="font-semibold">{org.name}</p><p className="text-sm text-slate-500">{org.slug} · {new Date(org.created_at).toLocaleDateString("es-AR")}</p></article>)}</div></section><section className="mt-8"><h2 className="text-lg font-semibold">Administradores de plataforma ({admins?.length ?? 0})</h2><p className="mt-2 text-sm text-slate-600">Los administradores globales se gestionan desde la base de datos; nunca desde el cliente.</p></section></main>;
}
