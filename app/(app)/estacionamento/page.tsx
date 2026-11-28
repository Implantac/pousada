import { supabaseServer } from "@/lib/supabase/server";
import { PageHeader, Banner, EmptyState, AtivoBadge, Field } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { saveVaga, toggleVaga, vincularVaga } from "../actions";
import { Car, Link2 } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function EstacionamentoPage(props: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const searchParams = await props.searchParams;
  const supabase = await supabaseServer();
  const [{ data: vagas }, { data: acomodacoes }] = await Promise.all([
    supabase.from("estacionamento").select("*, acomodacoes(nome)").order("codigo"),
    supabase.from("acomodacoes").select("id, nome").eq("ativo", true).order("numero"),
  ]);

  const ativas = (vagas || []).filter((v: any) => v.ativo).length;
  const vinculadas = (vagas || []).filter((v: any) => v.acomodacao_id).length;

  return (
    <>
      <PageHeader title="Estacionamento" subtitle="Vagas e vínculo com acomodações" />
      <Banner searchParams={searchParams} />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="card p-4"><p className="label">Vagas ativas</p><p className="font-display text-2xl font-semibold">{ativas}<span className="text-sm text-pine-600/60"> / {(vagas || []).length}</span></p></div>
        <div className="card p-4"><p className="label">Vinculadas a quartos</p><p className="font-display text-2xl font-semibold">{vinculadas}</p></div>
        <div className="card p-4"><p className="label">Livres</p><p className="font-display text-2xl font-semibold">{ativas - vinculadas}</p></div>
      </div>

      <form action={saveVaga} className="card mb-5 flex flex-wrap items-end gap-3 p-4">
        <Field label="Nova vaga (código)"><input name="codigo" required placeholder="V-06" className="input w-40" /></Field>
        <SubmitButton label="Adicionar vaga" className="btn-brass" />
      </form>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px]">
            <thead className="bg-pine-100/50">
              <tr><th className="th"><Car size={14} className="inline" /> Vaga</th><th className="th">Tipo</th><th className="th">Acomodação vinculada</th><th className="th">Status</th><th className="th text-right">Ações</th></tr>
            </thead>
            <tbody className="divide-y divide-pine-100">
              {(vagas || []).map((v: any) => (
                <tr key={v.id} className="transition hover:bg-[#F4F8F5]">
                  <td className="td font-semibold text-pine-900">{v.codigo}</td>
                  <td className="td capitalize">{v.tipo}</td>
                  <td className="td">
                    <form action={vincularVaga} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={v.id} />
                      <select name="acomodacao_id" defaultValue={v.acomodacao_id ?? ""} className="input w-52 !py-1.5 text-xs">
                        <option value="">Sem vínculo</option>
                        {(acomodacoes || []).map((a: any) => <option key={a.id} value={a.id}>{a.nome}</option>)}
                      </select>
                      <button title="Salvar vínculo" className="rounded-lg border border-pine-100 p-1.5 text-pine-700 hover:bg-pine-100"><Link2 size={14} /></button>
                    </form>
                  </td>
                  <td className="td"><AtivoBadge ativo={v.ativo} /></td>
                  <td className="td text-right">
                    <form action={toggleVaga} className="inline">
                      <input type="hidden" name="id" value={v.id} /><input type="hidden" name="ativo" value={String(v.ativo)} />
                      <button className={`text-[11px] font-semibold hover:underline ${v.ativo ? "text-red-600" : "text-emerald-700"}`}>{v.ativo ? "Desativar" : "Ativar"}</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {(!vagas || vagas.length === 0) && <div className="p-6"><EmptyState title="Nenhuma vaga cadastrada" hint="Adicione a primeira vaga no formulário acima." /></div>}
        </div>
      </div>
    </>
  );
}
