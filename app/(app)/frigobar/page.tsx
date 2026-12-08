import { supabaseServer } from "@/lib/supabase/server";
import { fmtMoeda, fmtDataHora } from "@/lib/utils";
import { PageHeader, Banner, EmptyState, AtivoBadge, Field } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { saveItemFrigobar, toggleItemFrigobar, addConsumoItem, addConsumoLivre, deleteConsumo } from "../actions";
import { Wine, ShoppingCart, Trash2, Pencil } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function FrigobarPage(
  props: { searchParams: Promise<{ ok?: string; erro?: string; edit?: string; reserva?: string }> }
) {
  const searchParams = await props.searchParams;
  const supabase = await supabaseServer();
  const editId = Number(searchParams.edit || 0);
  const preselectReserva = Number(searchParams.reserva || 0);

  const [{ data: itens }, { data: reservasAtivas }, { data: consumos }, { data: estoqueItens }] = await Promise.all([
    supabase.from("itens_frigobar").select("*").order("nome"),
    supabase.from("reservas").select("id, acomodacoes(nome), clientes(nome)").in("status", ["checkin", "reservada"]).order("checkin"),
    supabase.from("consumo").select("id, descricao, quantidade, valor_unitario, total, created_at, reservas(id, acomodacoes(nome))").order("created_at", { ascending: false }).limit(40),
    supabase.from("itens_estoque").select("id, nome, quantidade, unidade").eq("ativo", true).order("nome"),
  ]);
  const estoqueNome = new Map<number, string>((estoqueItens || []).map((x: any) => [Number(x.id), `${x.nome} (${x.quantidade} ${x.unidade})`]));

  const editando = editId ? (itens || []).find((i: any) => i.id === editId) : null;
  const e: any = editando || {};
  const totalConsumo = (consumos || []).reduce((s: number, c: any) => s + Number(c.total), 0);

  return (
    <>
      <PageHeader title="Frigobar" subtitle="Itens, preços e consumo por reserva" />
      <Banner searchParams={searchParams} />

      <div className="grid gap-5 xl:grid-cols-5">
        {/* Itens do frigobar */}
        <div className="card p-5 xl:col-span-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-pine-950"><Wine size={18} className="text-brass-500" /> Itens</h2>
          <form action={saveItemFrigobar} className="mt-3 grid gap-2 sm:grid-cols-[1fr_110px_1fr_auto] sm:items-end">
            {editando && <input type="hidden" name="id" value={e.id} />}
            <Field label={editando ? "Editar item" : "Novo item"}>
              <input name="nome" required defaultValue={e.nome ?? ""} placeholder="Água mineral 500ml" className="input" />
            </Field>
            <Field label="Preço (R$)">
              <input name="valor" inputMode="decimal" defaultValue={e.valor ?? ""} placeholder="6,00" className="input" />
            </Field>
            <Field label="Baixa estoque (opcional)">
              <select name="estoque_item_id" defaultValue={e.estoque_item_id ?? ""} className="input">
                <option value="">— sem baixa —</option>
                {(estoqueItens || []).map((x: any) => (
                  <option key={x.id} value={x.id}>{x.nome} ({x.quantidade} {x.unidade})</option>
                ))}
              </select>
            </Field>
            <SubmitButton label={editando ? "Salvar" : "Adicionar"} className="btn-primary !px-3" />
          </form>
          <p className="mt-1.5 text-[11px] text-pine-600/70">Vincular a um item de estoque faz o lançamento de consumo debitar automaticamente a quantidade.</p>
          {editando && <a href="/frigobar" className="mt-2 inline-block text-xs text-pine-600 hover:underline">Cancelar edição</a>}
          <ul className="mt-4 max-h-[430px] divide-y divide-pine-100 overflow-y-auto">
            {(itens || []).map((i: any) => (
              <li key={i.id} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className={`truncate text-sm font-medium ${i.ativo ? "" : "text-pine-600/50 line-through"}`}>{i.nome}</p>
                  <p className="text-xs text-pine-600/70">{fmtMoeda(i.valor)}{i.estoque_item_id && estoqueNome.get(Number(i.estoque_item_id)) ? <> · ⇅ {estoqueNome.get(Number(i.estoque_item_id))}</> : null}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <AtivoBadge ativo={i.ativo} />
                  <a href={`/frigobar?edit=${i.id}`} className="rounded-lg border border-pine-100 p-1.5 text-pine-700 hover:bg-pine-100"><Pencil size={13} /></a>
                  <form action={toggleItemFrigobar}>
                    <input type="hidden" name="id" value={i.id} /><input type="hidden" name="ativo" value={String(i.ativo)} />
                    <button className="text-[10px] font-bold uppercase text-pine-600 hover:underline">{i.ativo ? "Off" : "On"}</button>
                  </form>
                </div>
              </li>
            ))}
            {(!itens || itens.length === 0) && <EmptyState title="Nenhum item" hint="Adicione o primeiro item acima." />}
          </ul>
        </div>

        {/* Lançar consumo */}
        <div className="space-y-5 xl:col-span-3">
          <div className="card p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-pine-950"><ShoppingCart size={18} className="text-brass-500" /> Lançar consumo</h2>
            <form action={addConsumoItem} className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_80px_auto]">
              <select name="reserva_id" required className="input" defaultValue={preselectReserva > 0 ? String(preselectReserva) : ""}>
                <option value="" disabled>Reserva (hospedado)…</option>
                {(reservasAtivas || []).map((r: any) => (
                  <option key={r.id} value={r.id}>#{r.id} — {r.acomodacoes?.nome} ({r.clientes?.nome ?? "avulso"})</option>
                ))}
              </select>
              <select name="item_id" required className="input" defaultValue="">
                <option value="" disabled>Item…</option>
                {(itens || []).filter((i: any) => i.ativo).map((i: any) => <option key={i.id} value={i.id}>{i.nome} — {fmtMoeda(i.valor)}</option>)}
              </select>
              <input type="number" min={1} name="quantidade" defaultValue={1} className="input" />
              <SubmitButton label="Lançar" className="btn-primary" />
            </form>
            <form action={addConsumoLivre} className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_80px_110px_auto]">
              <select name="reserva_id" required className="input" defaultValue="">
                <option value="" disabled>Reserva (hospedado)…</option>
                {(reservasAtivas || []).map((r: any) => (
                  <option key={r.id} value={r.id}>#{r.id} — {r.acomodacoes?.nome}</option>
                ))}
              </select>
              <input name="descricao" required placeholder="Consumo adicional (ex.: frigobar extra)" className="input" />
              <input type="number" min={1} name="quantidade" defaultValue={1} className="input" />
              <input name="valor_unitario" inputMode="decimal" placeholder="R$ unit." className="input" />
              <SubmitButton label="Lançar" className="btn-ghost" />
            </form>
          </div>

          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-pine-100 px-5 py-3">
              <h2 className="font-display text-base font-semibold text-pine-950">Consumos recentes</h2>
              <span className="badge bg-brass-400/20 text-brass-600">{fmtMoeda(totalConsumo)} lançado</span>
            </div>
            <ul className="max-h-[380px] divide-y divide-pine-100 overflow-y-auto">
              {(consumos || []).map((c: any) => (
                <li key={c.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-pine-900">{c.quantidade}× {c.descricao}</p>
                    <p className="text-[11px] text-pine-600/70">Reserva #{c.reservas?.id} · {c.reservas?.acomodacoes?.nome} · {fmtDataHora(c.created_at)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-semibold text-pine-800">{fmtMoeda(c.total)}</span>
                    <form action={deleteConsumo}>
                      <input type="hidden" name="id" value={c.id} />
                      <button title="Remover" className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"><Trash2 size={13} /></button>
                    </form>
                  </div>
                </li>
              ))}
              {(!consumos || consumos.length === 0) && <EmptyState title="Nenhum consumo lançado" />}
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}
