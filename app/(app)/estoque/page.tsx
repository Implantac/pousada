import { supabaseServer } from "@/lib/supabase/server";
import { PageHeader, Banner, EmptyState, AtivoBadge } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import EstoqueItemForm from "@/components/EstoqueItemForm";
import MovimentoEstoqueForm from "@/components/MovimentoEstoqueForm";
import { saveCategoriaEstoque, toggleItemEstoque } from "../actions";
import { Boxes, ArrowDownToLine, ArrowUpFromLine, AlertTriangle } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function EstoquePage(
  props: { searchParams: Promise<{ ok?: string; erro?: string; edit?: string }> }
) {
  const searchParams = await props.searchParams;
  const supabase = await supabaseServer();
  const editId = Number(searchParams.edit || 0);

  const [{ data: categorias }, { data: itens }, { data: movs }] = await Promise.all([
    supabase.from("categorias_estoque").select("*").order("nome"),
    supabase.from("itens_estoque").select("*, categorias_estoque(nome)").order("nome"),
    supabase.from("movimentacoes_estoque").select("*, itens_estoque(nome)").order("created_at", { ascending: false }).limit(15),
  ]);

  const editando = editId ? (itens || []).find((i: any) => i.id === editId) : null;
  const e: any = editando || {};
  const ativos = (itens || []).filter((i: any) => i.ativo);
  const criticos = ativos.filter((i: any) => Number(i.quantidade) <= Number(i.minimo));

  return (
    <>
      <PageHeader
        title="Estoque"
        subtitle="Controle de itens, entradas e saídas"
        actions={criticos.length > 0 && (
          <span className="badge bg-red-100 text-red-700"><AlertTriangle size={12} /> {criticos.length} item(ns) no mínimo</span>
        )}
      />
      <Banner searchParams={searchParams} />

      <div className="grid gap-5 xl:grid-cols-5">
        {/* Coluna esquerda */}
        <div className="space-y-5">
          <details open={Boolean(editando)} className="card group p-5">
            <summary className="flex cursor-pointer list-none items-center gap-2 font-display text-lg font-semibold text-pine-950">
              <Boxes size={18} className="text-brass-500" /> {editando ? `Editar — ${e.nome}` : "Novo item"}
            </summary>
            <EstoqueItemForm categorias={(categorias || []) as any[]} editando={editando} />
          </details>

          <div className="card p-5">
            <h2 className="font-display text-base font-semibold text-pine-950">Categorias</h2>
            <form action={saveCategoriaEstoque} className="mt-2 flex gap-2">
              <input name="nome" required placeholder="Nova categoria…" className="input flex-1" />
              <SubmitButton label="Adicionar" className="btn-primary !px-3" />
            </form>
            <ul className="mt-2 flex flex-wrap gap-2">
              {(categorias || []).map((c: any) => <li key={c.id} className="badge bg-pine-100 text-pine-800">{c.nome}</li>)}
            </ul>
          </div>

          <div className="card p-5">
            <h2 className="font-display text-base font-semibold text-pine-950">Movimentação rápida</h2>
            <MovimentoEstoqueForm itens={ativos} />
          </div>
        </div>

        {/* Tabela de itens */}
        <div className="space-y-5 xl:col-span-4">
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px]">
                <thead className="bg-pine-100/50">
                  <tr><th className="th">Item</th><th className="th hidden md:table-cell">Categoria</th><th className="th">Saldo</th><th className="th hidden lg:table-cell">Mínimo</th><th className="th">Status</th><th className="th text-right">Ações</th></tr>
                </thead>
                <tbody className="divide-y divide-pine-100">
                  {(itens || []).map((i: any) => {
                    const critico = Number(i.quantidade) <= Number(i.minimo);
                    return (
                      <tr key={i.id} className="transition hover:bg-[#F4F8F5]">
                        <td className="td font-medium">{i.nome}</td>
                        <td className="td hidden text-xs md:table-cell">{i.categorias_estoque?.nome ?? "—"}</td>
                        <td className={`td font-semibold ${critico ? "text-red-600" : ""}`}>{i.quantidade} {i.unidade} {critico && <AlertTriangle size={12} className="inline" />}</td>
                        <td className="td hidden text-xs lg:table-cell">{i.minimo} {i.unidade}</td>
                        <td className="td"><AtivoBadge ativo={i.ativo} /></td>
                        <td className="td text-right">
                          <div className="flex justify-end gap-2">
                            <a href={`/estoque?edit=${i.id}`} className="text-xs font-semibold text-pine-700 hover:underline">Editar</a>
                            <form action={toggleItemEstoque}>
                              <input type="hidden" name="id" value={i.id} /><input type="hidden" name="ativo" value={String(i.ativo)} />
                              <button className="text-xs font-semibold text-pine-600 hover:underline">{i.ativo ? "Desativar" : "Ativar"}</button>
                            </form>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {(!itens || itens.length === 0) && <div className="p-6"><EmptyState title="Estoque vazio" /></div>}
            </div>
          </div>

          <div className="card p-5">
            <h2 className="font-display text-base font-semibold text-pine-950">Últimas movimentações</h2>
            <ul className="mt-2 divide-y divide-pine-100">
              {(movs || []).map((m: any) => (
                <li key={m.id} className="flex items-center gap-3 py-2 text-sm">
                  {m.tipo === "entrada"
                    ? <ArrowDownToLine size={15} className="shrink-0 text-emerald-600" />
                    : <ArrowUpFromLine size={15} className="shrink-0 text-red-500" />}
                  <span className="min-w-0 flex-1 truncate">{m.tipo === "entrada" ? "+" : "−"}{m.quantidade} {m.itens_estoque?.nome}{m.motivo ? ` — ${m.motivo}` : ""}</span>
                  <span className="shrink-0 text-[11px] text-pine-600/60">{new Date(m.created_at).toLocaleDateString("pt-BR")}</span>
                </li>
              ))}
              {(!movs || movs.length === 0) && <p className="py-3 text-sm text-pine-600/60">Nenhuma movimentação registrada ainda.</p>}
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}
