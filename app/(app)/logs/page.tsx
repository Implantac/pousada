import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { supabaseServer } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/ui";
import { ScrollText, Download, ShieldCheck, Users } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function LogsPage(props: { searchParams: Promise<{ acao?: string; q?: string }> }) {
  const searchParams = await props.searchParams;
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: me } = await supabase.from("perfis").select("nivel").eq("id", user!.id).maybeSingle();
  if (me?.nivel !== 1) redirect("/?erro=" + encodeURIComponent("Área restrita a administradores."));

  const acao = (searchParams.acao || "").trim();
  const q = (searchParams.q || "").trim().replace(/[%,()]/g, " ").slice(0, 80);
  let query = supabase.from("logs").select("*").order("created_at", { ascending: false }).limit(150);
  if (acao) query = query.eq("acao", acao);
  if (q) query = query.or(`descricao.ilike.%${q}%,tabela.ilike.%${q}%`);
  const { data: logs } = await query;

  // Sessões de funcionários (admin): última atividade de login por usuário — via service role
  let sessoes: Array<{ id: string; email: string; nome: string | null; nivel: number | null; ativo: boolean | null; last_sign_in_at: string | null; created_at: string | null }> = [];
  let sessoesErro: string | null = null;
  try {
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceKey) throw new Error("SUPABASE_SERVICE_ROLE_KEY não configurada");
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: usersData, error: usersErr } = await admin.auth.admin.listUsers({ page: 1, perPage: 50 });
    if (usersErr) throw usersErr;
    const { data: perfisRows } = await supabase.from("perfis").select("id, nome, nivel, ativo");
    const perfilPorId = new Map(((perfisRows || []) as any[]).map((x) => [String(x.id), x]));
    sessoes = (usersData?.users || [])
      .map((u: any) => ({
        id: String(u.id),
        email: String(u.email ?? ""),
        nome: perfilPorId.get(String(u.id))?.nome ?? null,
        nivel: perfilPorId.get(String(u.id))?.nivel ?? null,
        ativo: perfilPorId.get(String(u.id))?.ativo ?? null,
        last_sign_in_at: u.last_sign_in_at ?? null,
        created_at: u.created_at ?? null,
      }))
      .sort((a, b) => String(b.last_sign_in_at ?? "").localeCompare(String(a.last_sign_in_at ?? "")));
  } catch (e) {
    sessoesErro = e instanceof Error ? e.message : String(e);
  }

  const ACTION_CLS: Record<string, string> = {
    cadastro: "bg-emerald-100 text-emerald-800",
    edição: "bg-sky-100 text-sky-800",
    status: "bg-amber-100 text-amber-800",
    exclusão: "bg-red-100 text-red-700",
    pagamento: "bg-emerald-100 text-emerald-800",
    pagamentos: "bg-emerald-100 text-emerald-800",
    entrada: "bg-emerald-100 text-emerald-800",
    saida: "bg-red-100 text-red-700",
    vínculo: "bg-violet-100 text-violet-800",
    estorno: "bg-red-100 text-red-700",
  };

  return (
    <>
      <PageHeader
        title="Auditoria"
        subtitle="Trilha de ações da equipe (quem fez o quê e quando)"
        actions={
          <form method="get" className="flex gap-2">
            <input name="q" defaultValue={q} placeholder="Buscar na descrição ou tabela…" className="input w-52" />
            <select name="acao" defaultValue={acao} className="input w-auto">
              <option value="">Todas as ações</option>
              {["cadastro", "edição", "status", "pagamento", "exclusão", "entrada", "saida", "vínculo", "estorno"].map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
            <button className="btn-primary">Filtrar</button>
            <a className="btn-ghost" href={`/api/relatorio?tipo=logs${acao ? `&acao=${encodeURIComponent(acao)}` : ""}${q ? `&q=${encodeURIComponent(q)}` : ""}`} title="Exportar os registros filtrados em CSV (Excel)"><Download size={15} /> CSV</a>
          </form>
        }
      />

      {/* Sessões dos funcionários (admin) */}
      <section className="card mb-4 overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-pine-100 px-5 py-3">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-pine-950"><Users size={17} className="text-brass-500" /> Acessos da equipe</h2>
          <span className="text-[10px] uppercase tracking-widest text-pine-600/70">últimos logins por conta</span>
        </div>
        {sessoesErro ? (
          <p className="px-5 py-3 text-[11px] text-amber-800">Não foi possível listar sessões: {sessoesErro}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead className="bg-pine-100/50">
                <tr><th className="th">Nome</th><th className="th">E-mail</th><th className="th">Nível</th><th className="th">Ativo</th><th className="th">Último acesso</th></tr>
              </thead>
              <tbody className="divide-y divide-pine-100">
                {sessoes.map((u) => (
                  <tr key={u.id} className="hover:bg-[#F4F8F5]">
                    <td className="td text-xs">{u.nome ?? "—"}</td>
                    <td className="td text-xs">{u.email}</td>
                    <td className="td text-xs">{u.nivel === 1 ? "Admin" : u.nivel === 2 ? "Equipe" : "—"}</td>
                    <td className="td text-xs">{u.ativo === false ? "Não" : "Sim"}</td>
                    <td className="td whitespace-nowrap text-xs text-pine-700">{u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "nunca"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="flex items-center gap-1 border-t border-pine-100 px-5 py-2 text-[10px] text-pine-600/70"><ShieldCheck size={11} /> Contas sem acesso há muito tempo devem ser desativadas em <strong>Funcionários</strong>. Nunca compartilhe a conta do admin.</p>
          </div>
        )}
      </section>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead className="bg-pine-100/50">
              <tr><th className="th">Quando</th><th className="th">Ação</th><th className="th">Tabela</th><th className="th">Descrição</th></tr>
            </thead>
            <tbody className="divide-y divide-pine-100">
              {(logs || []).map((l: any) => (
                <tr key={l.id} className="transition hover:bg-[#F4F8F5]">
                  <td className="td whitespace-nowrap text-xs text-pine-700">{new Date(l.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</td>
                  <td className="td"><span className={`badge ${ACTION_CLS[l.acao] ?? "bg-slate-100 text-slate-700"}`}>{l.acao}</span></td>
                  <td className="td text-xs">{l.tabela}</td>
                  <td className="td text-xs">{l.descricao}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {(!logs || logs.length === 0) && <div className="p-6"><EmptyState title="Nenhum registro de auditoria" hint="As ações da equipe aparecerão aqui." /></div>}
        </div>
      </div>
      <p className="mt-3 flex items-center gap-1 text-[11px] text-pine-600/60"><ScrollText size={12} /> Registros imutáveis via RLS: usuários autenticados só inserem; alterações e exclusões não são permitidas pela política atual (somente leitura para a equipe; manutenção via service role).</p>
    </>
  );
}
