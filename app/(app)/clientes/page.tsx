import { supabaseServer } from "@/lib/supabase/server";
import { fmtData } from "@/lib/utils";
import { PageHeader, Banner, EmptyState, AtivoBadge } from "@/components/ui";
import { toggleCliente } from "../actions";
import ClienteForm from "@/components/ClienteForm";
import { Pencil, UserPlus, Search } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ClientesPage(
  props: { searchParams: Promise<{ ok?: string; erro?: string; q?: string; edit?: string; page?: string }> }
) {
  const searchParams = await props.searchParams;
  const supabase = await supabaseServer();
  const q = (searchParams.q || "").trim();
  const editId = Number(searchParams.edit || 0);
  const page = Math.max(1, Number(searchParams.page) || 1);
  const pageSize = 40;
  const from = (page - 1) * pageSize;

  let query = supabase.from("clientes").select("*", { count: "exact" }).order("nome");
  if (q) query = query.ilike("nome", `%${q}%`);
  const { data: clientes, count } = await query.range(from, from + pageSize - 1);
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const pageHref = (p: number) => `/clientes?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) }).toString()}`;

  const editando = editId ? (clientes || []).find((c: any) => c.id === editId) || (await supabase.from("clientes").select("*").eq("id", editId).maybeSingle()).data : null;
  const e: any = editando || {};

  // Selo VIP por nº de estadias concluídas (regra configurável; migration 0010)
  const idsVisiveis = (clientes || []).map((c: any) => c.id);
  let vipMin = 3;
  const estVipRes = await supabase.from("estabelecimento").select("vip_min_estadias").limit(1).maybeSingle();
  if (!estVipRes.error) vipMin = Number((estVipRes.data as any)?.vip_min_estadias ?? 3);
  const vipSet = new Set<number>();
  if (idsVisiveis.length) {
    const rc = await supabase.from("reservas").select("cliente_id").eq("status", "checkout").in("cliente_id", idsVisiveis);
    const counts = new Map<number, number>();
    for (const r of (rc.data || []) as any[]) if (r.cliente_id) counts.set(r.cliente_id, (counts.get(r.cliente_id) || 0) + 1);
    for (const [id, n] of counts) if (n >= vipMin) vipSet.add(id);
  }

  return (
    <>
      <PageHeader title="Clientes" subtitle="Cadastro e consulta de hóspedes" />
      <Banner searchParams={searchParams} />

      <details id="cadastrar" open={Boolean(editando)} className="card group mb-5 scroll-mt-24 p-5">
        <summary className="flex cursor-pointer list-none items-center gap-2 font-display text-lg font-semibold text-pine-950">
          <UserPlus size={19} className="text-brass-500" />
          {editando ? `Editar cliente — ${e.nome}` : "Cadastrar novo cliente"}
          <span className="ml-auto text-xs font-normal text-pine-600/60 group-open:hidden">clique para expandir</span>
        </summary>
        <ClienteForm initial={editando ? e : null} />
      </details>

      <form method="get" className="mb-4 flex items-center gap-2">
        <div className="relative max-w-sm flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-pine-600/50" />
          <input name="q" defaultValue={q} placeholder="Buscar cliente pelo nome…" className="input pl-9" />
        </div>
        <button className="btn-primary">Buscar</button>
      </form>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] lg:min-w-[860px]">
            <thead className="bg-pine-100/50">
              <tr><th className="th">Nome</th><th className="th hidden md:table-cell">Documento</th><th className="th">Contato</th><th className="th hidden lg:table-cell">Nascimento</th><th className="th">Status</th><th className="th text-right">Ações</th></tr>
            </thead>
            <tbody className="divide-y divide-pine-100">
              {(clientes || []).map((c: any) => (
                <tr key={c.id} className="transition hover:bg-[#F4F8F5]">
                  <td className="td font-medium"><a href={`/clientes/${c.id}`} className="text-pine-900 transition hover:text-brass-600 hover:underline" title="Ver perfil e histórico">{c.nome}</a>{vipSet.has(c.id) && <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 align-middle text-[9px] font-bold uppercase tracking-wide text-amber-800">VIP</span>}</td>
                  <td className="td hidden text-xs text-pine-700 md:table-cell">{c.cpf || "—"}</td>
                  <td className="td text-xs">{c.celular || c.telefone || c.email || "—"}</td>
                  <td className="td hidden text-xs lg:table-cell">{fmtData(c.data_nascimento)}</td>
                  <td className="td"><AtivoBadge ativo={c.ativo} /></td>
                  <td className="td">
                    <div className="flex justify-end gap-1.5">
                      <a href={`/clientes?edit=${c.id}`} title="Editar" className="rounded-lg border border-pine-100 p-2 text-pine-700 transition hover:bg-pine-100"><Pencil size={15} /></a>
                      <form action={toggleCliente}>
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="ativo" value={String(c.ativo)} />
                        <button className={`rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition ${c.ativo ? "border-red-200 text-red-600 hover:bg-red-50" : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"}`}>
                          {c.ativo ? "Desativar" : "Ativar"}
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {(!clientes || clientes.length === 0) && <div className="p-6"><EmptyState title="Nenhum cliente encontrado" hint="Cadastre o primeiro hóspede no formulário acima." action={{ href: "#cadastrar", label: "Cadastrar hóspede" }} /></div>}
        </div>
        {pages > 1 && (
          <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-xs text-muted">
            <span>Página {page} de {pages} · {total} cliente(s)</span>
            <div className="flex gap-2">
              {page > 1 && <a className="btn-ghost !px-3 !py-1.5 text-xs" href={pageHref(page - 1)}>← Anterior</a>}
              {page < pages && <a className="btn-ghost !px-3 !py-1.5 text-xs" href={pageHref(page + 1)}>Próxima →</a>}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
