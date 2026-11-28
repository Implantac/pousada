import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { supabaseServer } from "@/lib/supabase/server";
import Sidebar from "@/components/Sidebar";
import BuscaGlobal from "@/components/BuscaGlobal";

export const dynamic = "force-dynamic";

async function logout() {
  "use server";
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect("/login");
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: perfil } = await supabase
    .from("perfis")
    .select("nome, nivel, ativo")
    .eq("id", user.id)
    .maybeSingle();

  const userName = perfil?.nome || user.email?.split("@")[0] || "Equipe";
  const nivel = perfil?.nivel ?? 2;
  const rawHoje = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Sao_Paulo",
  }).format(new Date());
  const hojeFmt = rawHoje.charAt(0).toUpperCase() + rawHoje.slice(1);

  return (
    <div className="flex min-h-screen bg-[#F6F8F7]">
      <Sidebar userName={userName} nivel={nivel} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-line bg-[#F6F8F7]/85 px-4 py-2.5 backdrop-blur print:hidden lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <p className="hidden text-[10px] font-semibold uppercase tracking-[.28em] text-muted/80 xl:block">
              {hojeFmt}
            </p>
            <BuscaGlobal />
          </div>
          <form action={logout}>
            <button className="flex items-center gap-2 rounded-xl border border-pine-100 bg-white px-3 py-1.5 text-xs font-semibold text-pine-800 transition hover:bg-pine-100/70">
              <LogOut size={14} /> Sair
            </button>
          </form>
        </header>
        <main className="min-w-0 flex-1 overflow-x-hidden p-4 print:p-0 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
