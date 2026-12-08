import { supabaseServer } from "@/lib/supabase/server";
import { fmtMoeda } from "@/lib/utils";
import { PageHeader, Banner, EmptyState, AtivoBadge, SituacaoBadge } from "@/components/ui";
import { toggleAcomodacao, toggleTipoAcomodacao, setAcomodacaoSituacao } from "../actions";
import AcomodacaoForm from "@/components/AcomodacaoForm";
import TipoAcomodacaoForm from "@/components/TipoAcomodacaoForm";
import { Pencil, BedDouble, Layers } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AcomodacoesPage(
  props: { searchParams: Promise<{ ok?: string; erro?: string; edit?: string }> }
) {
  const searchParams = await props.searchParams;
  const supabase = await supabaseServer();
  const editId = Number(searchParams.edit || 0);

  const [{ data: acomodacoes }, { data: tipos }] = await Promise.all([
    supabase.from("acomodacoes").select("*, tipos_acomodacao(nome)").order("numero"),
    supabase.from("tipos_acomodacao").select("*").order("nome"),
  ]);

  const editando = editId ? (acomodacoes || []).find((a: any) => a.id === editId) : null;
  const e: any = editando || {};

  return (
    <>
      <PageHeader title="Acomodações" subtitle="Tipos, quartos, diárias e ocupação visual" />
      <Banner searchParams={searchParams} />

      <div className="grid gap-5 xl:grid-cols-3">
        {/* Coluna esquerda: formulários */}
        <div className="space-y-5">
          <details open={Boolean(editando)} className="card group p-5">
            <summary className="flex cursor-pointer list-none items-center gap-2 font-display text-lg font-semibold text-pine-950">
              <BedDouble size={18} className="text-brass-500" />
              {editando ? `Editar — ${e.nome}` : "Nova acomodação"}
            </summary>
            <AcomodacaoForm tipos={tipos || []} initial={editando ? e : null} />
          </details>

          <details className="card group p-5">
            <summary className="flex cursor-pointer list-none items-center gap-2 font-display text-lg font-semibold text-pine-950">
              <Layers size={18} className="text-brass-500" /> Tipos de acomodação
            </summary>
            <TipoAcomodacaoForm />
            <ul className="mt-3 divide-y divide-pine-100">
              {(tipos || []).map((t: any) => (
                <li key={t.id} className="flex items-center justify-between py-2 text-sm">
                  <span className={t.ativo ? "" : "text-pine-600/50 line-through"}>{t.nome}</span>
                  <form action={toggleTipoAcomodacao}>
                    <input type="hidden" name="id" value={t.id} /><input type="hidden" name="ativo" value={String(t.ativo)} />
                    <button className="text-[11px] font-semibold text-pine-700 hover:underline">{t.ativo ? "Desativar" : "Ativar"}</button>
                  </form>
                </li>
              ))}
            </ul>
          </details>
        </div>

        {/* Coluna direita: cards das acomodações */}
        <div className="xl:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            {(acomodacoes || []).map((a: any) => (
              <div key={a.id} className="card overflow-hidden">
                <div className="h-2" style={{ background: a.cor }} />
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-lg font-semibold text-pine-950">{a.nome}</p>
                      <p className="text-[11px] uppercase tracking-widest text-pine-600/70">{a.tipos_acomodacao?.nome ?? "Sem tipo"}{a.numero ? ` · Nº ${a.numero}` : ""}</p>
                    </div>
                    <AtivoBadge ativo={a.ativo} />
                  </div>
                  <p className="mt-3 font-display text-2xl font-semibold text-pine-800">{fmtMoeda(a.valor_diaria)}<span className="text-xs font-normal text-pine-600/60"> /diária</span></p>
                  <p className="mt-1 text-xs text-pine-600/80">Capacidade: {a.capacidade} hóspede(s){a.descricao ? ` · ${a.descricao}` : ""}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <SituacaoBadge situacao={a.situacao} />
                    {([["disponivel", "Disp."], ["limpeza", "Limp."], ["manutencao", "Manut."]] as const).map(([s, label]) => {
                      const active = (a.situacao ?? "disponivel") === s;
                      const palette = s === "disponivel" ? "border-emerald-500 bg-emerald-600 text-white" : s === "limpeza" ? "border-amber-500 bg-amber-500 text-white" : "border-red-500 bg-red-600 text-white";
                      return (
                        <form key={s} action={setAcomodacaoSituacao}>
                          <input type="hidden" name="id" value={a.id} />
                          <input type="hidden" name="situacao" value={s} />
                          <button
                            title={s === "disponivel" ? "Marcar como disponível" : s === "limpeza" ? "Marcar como em limpeza" : "Marcar como em manutenção"}
                            className={`rounded-lg border px-2 py-1 text-[10px] font-bold uppercase tracking-wide transition ${active ? palette : "border-pine-100 text-pine-600 hover:bg-pine-100"}`}
                          >
                            {label}
                          </button>
                        </form>
                      );
                    })}
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-pine-100 pt-3">
                    <a href={`/acomodacoes?edit=${a.id}`} className="flex items-center gap-1 text-xs font-semibold text-pine-700 hover:underline"><Pencil size={13} /> Editar</a>
                    <form action={toggleAcomodacao}>
                      <input type="hidden" name="id" value={a.id} /><input type="hidden" name="ativo" value={String(a.ativo)} />
                      <button className={`text-xs font-semibold hover:underline ${a.ativo ? "text-red-600" : "text-emerald-700"}`}>{a.ativo ? "Desativar" : "Ativar"}</button>
                    </form>
                  </div>
                </div>
              </div>
            ))}
          </div>
          {(!acomodacoes || acomodacoes.length === 0) && <EmptyState title="Nenhuma acomodação cadastrada" />}
        </div>
      </div>
    </>
  );
}
