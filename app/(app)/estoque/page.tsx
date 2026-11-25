import { supabaseServer } from "@/lib/supabase/server";
import { PageHeader, Banner, EmptyState, AtivoBadge, Field } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { saveCategoriaEstoque, saveItemEstoque, toggleItemEstoque, movimentarEstoque } from "../actions";
import { Boxes, ArrowDownToLine, ArrowUpFromLine, AlertTriangle } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function EstoquePage({ searchParams }: { searchParams: { ok?: string; erro?: string; edit?: string } }) {
  const supabase = supabaseServer();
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
            <form action={saveItemEstoque} className="mt-4 space-y-3">
              {editando && <input type="hidden" name="id" value={e.id} />}
              <Field label="Nome *"><input name="nome" required defaultValue={e.nome ?? ""} className="input" /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Categoria">
                  <select name="categoria_id" defaultValue={e.categoria_id ?? ""} className="input">
                    <option value="">—</option>
                    {(categorias || []).map((c: any) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                  </select>
                </Field>
                <Field label="Unidade"><input name="unidade" defaultValue={e.unidade ?? "un"} className="input" /></Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {!editando && <Field label="Qtd. inicial"><input name="quantidade" inputMode="decimal" defaultValue="0" className="input" /></Field>}
                <Field label="Estoque mínimo"><input name="minimo" inputMode="decimal" defaultValue={e.minimo ?? 0} className="input" /></Field>
              </div>
              <div className="flex gap-2">
                <SubmitButton label={editando ? "Salvar" : "Cadastrar"} className="btn-brass" />
                {editando && <a href="/estoque" className="btn-ghost">Cancelar</a>}
              </div>
            </form>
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
            <form action={movimentarEstoque} className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto_90px_1fr_auto]">
              <select name="item_id" required className="input" defaultValue="">
                <option value="" disabled>Item…</option>
                {ativos.map((i: any) => <option key={i.id} value={i.id}>{i.nome} ({i.quantidade} {i.unidade})</option>)}
              </select>
              <select name="tipo" className="input" defaultValue="entrada">
                <option value="entrada">Entrada</option>
                <option value="saida">Saída</option>
              </select>
              <input name="quantidade" required inputMode="decimal" placeholder="Qtd" className="input" />
              <input name="motivo" placeholder="Motivo (opcional)" className="input" />
              <SubmitButton label="Registrar" className="btn-primary" />
            </form>
          </div>
        </div>

        {/* Tabela de itens */}
        <div className="space-y-5 xl:col-span-4">
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px]">
                <thead className="bg-pine-100/50">
                  <tr><th className="th">Item</th><th className="th">Categoria</th><th className="th">Saldo</th><th className="th">Mínimo</th><th className="th">Status</th><th className="th text-right">Ações</th></tr>
                </thead>
                <tbody className="divide-y divide-pine-100">
                  {(itens || []).map((i: any) => {
                    const critico = Number(i.quantidade) <= Number(i.minimo);
                    return (
                      <tr key={i.id} className="transition hover:bg-cream">
                        <td className="td font-medium">{i.nome}</td>
                        <td className="td text-xs">{i.categorias_estoque?.nome ?? "—"}</td>
                        <td className={`td font-semibold ${critico ? "text-red-600" : ""}`}>{i.quantidade} {i.unidade} {critico && <AlertTriangle size={12} className="inline" />}</td>
                        <td className="td text-xs">{i.minimo} {i.unidade}</td>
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
