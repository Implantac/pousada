import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { PageHeader, Banner } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { saveLogo } from "../actions";
import EstabelecimentoForm from "@/components/EstabelecimentoForm";
import IcalSync from "@/components/IcalSync";
import { salvarHousekeepingPin, salvarPosVendaConfig, salvarMetas, salvarTarifaSazonal, toggleTarifaSazonal, excluirTarifaSazonal } from "../actions";
import { ImageUp, Sparkles, HeartHandshake, Target, CalendarClock, Trash2 } from "lucide-react";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

export default async function ConfiguracoesPage(props: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const searchParams = await props.searchParams;
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: me } = await supabase.from("perfis").select("nivel").eq("id", user!.id).maybeSingle();
  if (me?.nivel !== 1) redirect("/?erro=" + encodeURIComponent("Área restrita a administradores."));

  const { data } = await supabase.from("estabelecimento").select("*").limit(1).maybeSingle();
  const e: any = data ?? {};
  const { data: acomodacoesData } = await supabase.from("acomodacoes").select("id, nome, ativo").order("nome");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "pousada-sossego.vercel.app";
  const proto = h.get("x-forwarded-proto") ?? "https";
  const feedUrl = e?.ical_token ? `${proto}://${host}/api/ical/${e.ical_token}` : null;
  const tplRes = await supabase.from("pos_venda_templates").select("chave, nome, corpo, ativo");
  const templates = Object.fromEntries(((tplRes.data || []) as any[]).map((t) => [t.chave, t]));
  const tplTabelaOk = !tplRes.error;
  const tarifasRes = await supabase.from("tarifas_sazonais").select("*, acomodacoes(nome)").order("de", { ascending: false }).limit(50);
  const tarifasOk = !tarifasRes.error;
  const tarifasList = (tarifasRes.data || []) as any[];
  const metasProbe = await supabase.from("estabelecimento").select("id, meta_receita_mes, meta_diarias_mes").limit(1).maybeSingle();
  const metasOk = !metasProbe.error;
  const metaReceita = metasOk ? (metasProbe.data as any)?.meta_receita_mes : null;
  const metaDiarias = metasOk ? (metasProbe.data as any)?.meta_diarias_mes : null;

  const PV_CAMPOS: { chave: string; label: string }[] = [
    { chave: "agradecimento", label: "Agradecimento (D+1 do check-out)" },
    { chave: "nps", label: "Pedido de avaliação (NPS 0–10)" },
    { chave: "reativacao", label: "Reengajamento (hóspede dormente)" },
  ];

  return (
    <>
      <PageHeader title="Estabelecimento" subtitle="Dados do negócio exibidos em documentos e comprovantes" />
      <Banner searchParams={searchParams} />

      <div className="grid gap-5 xl:grid-cols-3">
        <EstabelecimentoForm dados={e} />

        <form action={saveLogo} className="card flex flex-col items-center gap-4 p-6 text-center">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-pine-950"><ImageUp size={18} className="text-brass-500" /> Logo do estabelecimento</h2>
          {e.logo_url
            ? <img src={e.logo_url} alt="Logo atual" className="h-28 w-28 rounded-2xl border border-pine-100 object-contain p-2" />
            : <div className="flex h-28 w-28 items-center justify-center rounded-2xl border border-dashed border-pine-100 text-[11px] uppercase tracking-widest text-pine-600/50">Sem logo</div>}
          <input type="file" name="logo" accept=".png,.jpg,.jpeg,.webp,.svg" required className="text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-pine-800 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-cream hover:file:bg-pine-700" />
          <p className="text-[11px] text-pine-600/60">PNG, JPG, WEBP ou SVG · até 2 MB · fundo transparente recomendado</p>
          <SubmitButton label="Enviar logo" className="btn-primary" />
        </form>
      </div>

      <IcalSync feedUrl={feedUrl} acomodacoes={(acomodacoesData ?? []) as any[]} />

      <section className="card mt-5 p-6">
        <h2 className="flex items-center gap-2 font-display text-base font-semibold text-pine-950"><HeartHandshake size={18} className="text-brass-500" /> Pós-venda — mensagens e regra VIP</h2>
        <p className="mt-1 text-xs text-pine-600">Use <code>{"{{primeiro_nome}}"}</code>, <code>{"{{nome}}"}</code>, <code>{"{{link_nps}}"}</code>, <code>{"{{ultima_estada}}"}</code> e <code>{"{{pousada}}"}</code> como marcadores. O NPS envia a página <code>/nps/&lt;token&gt;</code> — cliente avaliando 0–6 dispara alerta em Auditoria; 9–10 abre o atalho do Google.</p>
        {!tplTabelaOk && <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">Rode a migration <code>0010_pos_venda.sql</code> no SQL Editor para ativar (templates/NPS).</p>}
        <form action={salvarPosVendaConfig} className="mt-3 grid gap-4">
          <div className="grid gap-4 lg:grid-cols-3">
            {PV_CAMPOS.map(({ chave, label }) => {
              const t: any = templates[chave];
              return (
                <div key={chave}>
                  <label className="label" htmlFor={`tpl_${chave}`}>{t?.nome ?? label}</label>
                  <textarea id={`tpl_${chave}`} name={`tpl_${chave}`} defaultValue={t?.corpo ?? ""} rows={6} className="input min-h-[130px] text-[11px] leading-snug" disabled={!tplTabelaOk} />
                  <label className="mt-1.5 flex cursor-pointer items-center gap-2 text-[10px] font-semibold uppercase tracking-widest text-pine-600">
                    <input type="checkbox" name={`ativo_${chave}`} value="1" defaultChecked={t?.ativo !== false} className="h-4 w-4" disabled={!tplTabelaOk} /> Ativo
                  </label>
                </div>
              );
            })}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="label">Link do Google (avaliações)</span>
              <input type="url" name="google_review_url" defaultValue={e?.google_review_url ?? ""} placeholder="https://g.page/r/.../review" className="input" />
            </label>
            <label className="block">
              <span className="label">Estadias mínimas para VIP</span>
              <input type="number" name="vip_min_estadias" min={1} max={99} defaultValue={Number(e?.vip_min_estadias ?? 3)} className="input" />
            </label>
          </div>
          <div><button className="btn-primary" type="submit">Salvar pós-venda</button></div>
        </form>
      </section>

      <section className="card mt-5 p-6">
        <h2 className="flex items-center gap-2 font-display text-base font-semibold text-pine-950"><Target size={18} className="text-brass-500" /> Metas do mês</h2>
        <p className="mt-1 text-xs text-pine-600">Receita e diárias esperadas para o mês (competência check-out). O <strong>Painel</strong> mostra o progresso, o ritmo (pace vs mesmo período do mês anterior) e a projeção de fechamento.</p>
        {!metasOk && <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">Rode a migration <code>0011_metas.sql</code> no SQL Editor para ativar as metas.</p>}
        <form action={salvarMetas} className="mt-3 flex max-w-2xl flex-wrap items-end gap-3">
          <label className="block">
            <span className="label">Meta de receita do mês (R$)</span>
            <input type="number" name="meta_receita_mes" min={0} step="0.01" inputMode="decimal" defaultValue={metaReceita ?? ""} placeholder="ex.: 25000" className="input w-44" disabled={!metasOk} />
          </label>
          <label className="block">
            <span className="label">Meta de diárias vendidas</span>
            <input type="number" name="meta_diarias_mes" min={0} step="1" inputMode="numeric" defaultValue={metaDiarias ?? ""} placeholder="ex.: 90" className="input w-40" disabled={!metasOk} />
          </label>
          <button className="btn-primary" type="submit" disabled={!metasOk}>Salvar metas</button>
        </form>
        <p className="mt-1.5 text-[10px] text-pine-600/70">Deixe em branco para remover a meta. A comparação usa check-outs do mês atual.</p>
      </section>

      <section className="card mt-5 p-6">
        <h2 className="flex items-center gap-2 font-display text-base font-semibold text-pine-950"><CalendarClock size={18} className="text-brass-500" /> Tarifas sazonais &amp; feriados</h2>
        <p className="mt-1 text-xs text-pine-600">Diária especial por faixa de datas. Específica de uma acomodação vence a global (“todas”); faixa mais estreita vence entre do mesmo nível. A reserva soma noite a noite na criação — feriados entram no preço automaticamente.</p>
        {!tarifasOk && <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">Rode a migration <code>0012_tarifas_sazonais.sql</code> no SQL Editor para ativar.</p>}
        <form action={salvarTarifaSazonal} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="block sm:col-span-2">
            <span className="label">Nome *</span>
            <input name="nome" required placeholder="Ex.: Natal &amp; Réveillon" className="input" maxLength={80} disabled={!tarifasOk} />
          </label>
          <label className="block">
            <span className="label">Diária (R$) *</span>
            <input name="valor_diaria" inputMode="decimal" required placeholder="850,00" className="input" disabled={!tarifasOk} />
          </label>
          <label className="block">
            <span className="label">De *</span>
            <input type="date" name="de" required className="input" disabled={!tarifasOk} />
          </label>
          <label className="block">
            <span className="label">Até *</span>
            <input type="date" name="ate" required className="input" disabled={!tarifasOk} />
          </label>
          <label className="block">
            <span className="label">Acomodação</span>
            <select name="acomodacao_id" className="input" defaultValue="" disabled={!tarifasOk}>
              <option value="">Todas</option>
              {(acomodacoesData ?? []).map((a: any) => <option key={a.id} value={a.id}>{a.nome}</option>)}
            </select>
          </label>
          <div className="sm:col-span-2 lg:col-span-6"><button className="btn-primary" type="submit" disabled={!tarifasOk}>Adicionar tarifa</button></div>
        </form>
        {tarifasList.length > 0 && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-xs">
              <thead className="bg-pine-100/50 text-left">
                <tr><th className="th">Nome</th><th className="th">Acomodação</th><th className="th">Vigência</th><th className="th">Diária</th><th className="th">Ativa</th><th className="th w-24"></th></tr>
              </thead>
              <tbody className="divide-y divide-pine-100">
                {tarifasList.map((t) => (
                  <tr key={t.id} className={t.ativo === false ? "opacity-50" : ""}>
                    <td className="td font-semibold text-pine-900">{t.nome}</td>
                    <td className="td">{t.acomodacao_id === null ? "Todas" : (t.acomodacoes?.nome ?? `#${t.acomodacao_id}`)}</td>
                    <td className="td whitespace-nowrap">{String(t.de).split("-").reverse().join("/")} → {String(t.ate).split("-").reverse().join("/")}</td>
                    <td className="td">{Number(t.valor_diaria).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
                    <td className="td">
                      <form action={toggleTarifaSazonal} className="inline">
                        <input type="hidden" name="id" value={t.id} />
                        <input type="hidden" name="ativo" value={String(t.ativo !== false)} />
                        <button className="text-[10px] font-bold uppercase tracking-widest text-pine-700 hover:underline">{t.ativo !== false ? "Sim" : "Não"}</button>
                      </form>
                    </td>
                    <td className="td">
                      <form action={excluirTarifaSazonal} className="inline">
                        <input type="hidden" name="id" value={t.id} />
                        <button aria-label="Excluir tarifa" title="Excluir tarifa" className="rounded-lg border border-red-200 p-1.5 text-red-600 transition hover:bg-red-50"><Trash2 size={13} /></button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card mt-5 p-6">
        <h2 className="flex items-center gap-2 font-display text-base font-semibold text-pine-950"><Sparkles size={18} className="text-brass-500" /> PIN da camareira (limpeza)</h2>
        <p className="mt-1 text-xs text-pine-600">A camareira abre <strong>/limpeza</strong> no celular, digita esse PIN e libera quartos. Só números (4–8 dígitos). {e?.housekeeping_pin ? <span className="font-semibold text-emerald-700">PIN definido ✓</span> : <span className="font-semibold text-amber-700">Nenhum PIN definido — visão bloqueada</span>}</p>
        <form action={salvarHousekeepingPin} className="mt-2 flex max-w-md items-end gap-2">
          <label className="block flex-1">
            <span className="label">Novo PIN {e?.housekeeping_pin ? "(ou vazio para remover)" : ""}</span>
            <input type="password" name="housekeeping_pin" inputMode="numeric" autoComplete="off" pattern="[0-9]{4,8}" placeholder="••••" className="input tracking-[.4em]" />
          </label>
          <button className="btn-primary" type="submit">{e?.housekeeping_pin ? "Trocar / remover" : "Definir PIN"}</button>
        </form>
        <p className="mt-1.5 text-[10px] leading-snug text-pine-600/70">Ao fazer o check-out, a acomodação passa sozinha para <strong>limpeza</strong>. A camareira libera em <code>/limpeza</code>; a acomodação volta a ser vendável na hora. Se quiser, a recepção também libera manualmente em <code>/acomodacoes</code>.</p>
      </section>
    </>
  );
}
