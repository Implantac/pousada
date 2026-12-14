import { supabaseServer } from "@/lib/supabase/server";
import { fmtMoeda, fmtData, hojeISO } from "@/lib/utils";
import PrintButton from "@/components/PrintButton";
import Link from "next/link";
import { ArrowLeft, Crown, FileText } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "Fechamento gerencial — Pousada do Sossego" };

const mesLabel = (mes: string) => {
  const [y, m] = mes.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
};

export default async function GerencialPage(props: { searchParams: Promise<{ mes?: string; comp?: string }> }) {
  const searchParams = await props.searchParams;
  const supabase = await supabaseServer();
  const mes = /^\d{4}-\d{2}$/.test(searchParams.mes || "")
    ? searchParams.mes!
    : new Date().toLocaleDateString("sv-SE").slice(0, 7);
  const comp = searchParams.comp === "checkin" ? "checkin" : "checkout";
  const compLabel = comp === "checkin" ? "check-in" : "check-out";
  const [y, m] = mes.split("-").map(Number);
  const inicio = `${mes}-01`;
  const fim = new Date(y, m, 0).toISOString().slice(0, 10);
  const diasNoMes = new Date(y, m, 0).getDate();
  const isMesAtual = mes === hojeISO().slice(0, 7);
  const baseDias = isMesAtual ? Number(hojeISO().slice(8, 10)) : diasNoMes;

  const [reservasRes, despesasRes, consumoRes, formasRes, estRes, acomRes, npsRes, allFinRes, criadasRes] =
    await Promise.all([
      supabase
        .from("reservas")
        .select("id, checkin, checkout, diarias, valor_total, valor_pago, canal, cliente_id, acomodacao_id, acomodacoes(nome), clientes(nome)")
        .eq("status", "checkout")
        .gte(comp, inicio)
        .lte(comp, fim),
      supabase.from("despesas").select("categoria, valor").gte("data", inicio).lte("data", fim),
      supabase.from("consumo").select("total, forma_pagamento_id").gte("created_at", `${inicio}T00:00:00`).lte("created_at", `${fim}T23:59:59`),
      supabase.from("formas_pagamento").select("id, nome"),
      supabase.from("estabelecimento").select("razao_social, nome_fantasia, cnpj, telefone, celular, logo_url, vip_min_estadias").limit(1).maybeSingle(),
      supabase.from("acomodacoes").select("*", { count: "exact", head: true }).eq("ativo", true),
      supabase.from("nps_respostas").select("nota, created_at").gte("created_at", `${inicio}T00:00:00`).lte("created_at", `${fim}T23:59:59`),
      supabase.from("reservas").select("cliente_id, acomodacao_id").eq("status", "checkout"),
      supabase.from("reservas").select("status, created_at").gte("created_at", `${inicio}T00:00:00`).lte("created_at", `${fim}T23:59:59`),
    ]);

  const rows = (reservasRes.data || []) as any[];
  const despesas = ((despesasRes.data || []) as any[]);
  const consumos = ((consumoRes.data || []) as any[]);
  const formas = (formasRes.data || []) as any[];
  const est: any = estRes.data ?? {};
  const estabelecimentoNome = est?.nome_fantasia || est?.razao_social || "Pousada do Sossego";
  const vipMin = Number(est?.vip_min_estadias ?? 3);
  const totAcom = acomRes.count || 0;
  const tabelasOk = !reservasRes.error && !despesasRes.error && !consumoRes.error;

  // ---- KPIs do mês (competência)
  const faturado = rows.reduce((s, r) => s + Number(r.valor_total), 0);
  const recebido = rows.reduce((s, r) => s + Number(r.valor_pago), 0);
  const diarias = rows.reduce((s, r) => s + Number(r.diarias), 0);
  const hospedagens = rows.length;
  const aReceber = Math.max(0, faturado - recebido);
  const totalConsumo = consumos.reduce((s, c) => s + Number(c.total), 0);
  const totalDespesas = despesas.reduce((s, d) => s + Number(d.valor), 0);
  const receitaTotal = faturado + totalConsumo;
  const resultado = receitaTotal - totalDespesas;
  const margem = receitaTotal > 0 ? (resultado / receitaTotal) * 100 : null;
  const ocupacao = totAcom > 0 ? Math.min(100, (diarias / (totAcom * baseDias)) * 100) : null;
  const adr = diarias > 0 ? faturado / diarias : 0;
  const revpar = totAcom > 0 ? faturado / (totAcom * baseDias) : 0;
  const ticketMedio = hospedagens > 0 ? faturado / hospedagens : 0;

  // ---- cancelamentos e criação no mês
  const criadas = (criadasRes.data || []) as any[];
  const canceladas = criadas.filter((r) => r.status === "cancelada").length;
  const taxaCanc = criadas.length > 0 ? (canceladas / criadas.length) * 100 : null;

  // ---- despesas por categoria
  const despPorCat = new Map<string, number>();
  for (const d of despesas) despPorCat.set(d.categoria, (despPorCat.get(d.categoria) || 0) + Number(d.valor));
  const despCats = [...despPorCat.entries()].sort((a, b) => b[1] - a[1]);
  const maxCat = despCats.reduce((mx, [, v]) => Math.max(mx, v), 0);

  // ---- recebido por forma (reservas + consumos)
  const porForma = new Map<number, number>();
  for (const r of rows) if (r.forma_pagamento_id) porForma.set(r.forma_pagamento_id, (porForma.get(r.forma_pagamento_id) || 0) + Number(r.valor_pago));
  const chartFormas = formas
    .map((f: any) => ({ nome: f.nome, total: (porForma.get(f.id) || 0) }))
    .filter((f) => f.total > 0)
    .sort((a, b) => b.total - a.total);

  // ---- ranking de acomodações (competência do mês) + histórico
  const rankMap = new Map<number, { nome: string; estadias: number; faturado: number }>();
  for (const r of rows) {
    const idA = Number(r.acomodacao_id ?? 0);
    const nome = r.acomodacoes?.nome ?? `Acomodação #${idA || "?"}`;
    const cur = rankMap.get(idA) || { nome, estadias: 0, faturado: 0 };
    cur.estadias += 1;
    cur.faturado += Number(r.valor_total);
    rankMap.set(idA, cur);
  }
  const ranking = [...rankMap.values()].sort((a, b) => b.faturado - a.faturado).slice(0, 8);

  // ---- canais (competência do mês)
  const canalMap = new Map<string, { estadias: number; faturado: number }>();
  for (const r of rows) {
    const nome = String(r.canal ?? "").trim() || "Não informado";
    const cur = canalMap.get(nome) || { estadias: 0, faturado: 0 };
    cur.estadias += 1;
    cur.faturado += Number(r.valor_total);
    canalMap.set(nome, cur);
  }
  const canais = [...canalMap.entries()].map(([nome, v]) => ({ nome, ...v })).sort((a, b) => b.faturado - a.faturado);
  const totCanais = canais.reduce((s, c) => s + c.faturado, 0);

  // ---- NPS do mês (respostas no período)
  const nps = (npsRes.data || []) as any[];
  const notas = nps.map((n) => Number(n.nota));
  const npsResp = notas.length;
  const promotoras = notas.filter((n) => n >= 9).length;
  const neutras = notas.filter((n) => n >= 7 && n <= 8).length;
  const detratoras = notas.filter((n) => n <= 6).length;
  const npsIdx = npsResp > 0 ? Math.round(((promotoras - detratoras) / npsResp) * 100) : null;

  // ---- VIP (histórico total, checkouts)
  const freq = new Map<number, number>();
  for (const r of ((allFinRes.data || []) as any[])) {
    if (r.cliente_id) freq.set(Number(r.cliente_id), (freq.get(Number(r.cliente_id)) || 0) + 1);
  }
  const hospedesVip = [...freq.values()].filter((v) => v >= vipMin).length;

  const recentes = rows.slice().sort((a, b) => String(b.checkout).localeCompare(String(a.checkout))).slice(0, 8);

  return (
    <div className="mx-auto max-w-5xl">
      {/* Controles (fora da impressão) */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/relatorios" className="inline-flex items-center gap-1.5 text-xs font-semibold text-pine-700 hover:underline">
          <ArrowLeft size={14} /> Voltar aos relatórios
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <form method="get" className="flex items-center gap-2">
            <input type="month" name="mes" defaultValue={mes} className="input" aria-label="Mês de referência" />
            <select name="comp" defaultValue={comp} className="input" aria-label="Competência">
              <option value="checkout">Competência: check-out</option>
              <option value="checkin">Competência: check-in</option>
            </select>
            <button className="btn-primary">Gerar</button>
          </form>
          <PrintButton className="btn-brass inline-flex items-center gap-1.5" />
        </div>
      </div>

      {!tabelasOk && (
        <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-900 print:hidden">Alguns dados não carregaram — o PDF pode sair incompleto.</p>
      )}

      {/* ===== DOCUMENTO (A4) ===== */}
      <article className="card overflow-hidden print:border-0 print:shadow-none print:ring-0">
        {/* Cabeçalho do documento */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-pine-800 bg-pine-950 px-6 py-5 text-cream">
          <div className="flex items-center gap-4">
            {est?.logo_url && (
              <img src={est.logo_url} alt="Logo" className="h-16 w-16 rounded-xl bg-white object-contain p-1" />
            )}
            <div>
              <p className="font-display text-xl font-bold leading-tight">{estabelecimentoNome}</p>
              <p className="mt-0.5 text-[11px] text-cream/80">
                {est?.cnpj ? `${est.cnpj} · ` : ""}{est?.celular || est?.telefone || ""}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="inline-flex items-center gap-1.5 rounded-lg bg-brass-400 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.2em] text-pine-950">
              <FileText size={12} /> Fechamento gerencial
            </p>
            <p className="mt-2 font-display text-2xl font-bold capitalize">{mesLabel(mes)}</p>
            <p className="text-[10px] text-cream/70">Competência de {compLabel}{isMesAtual ? " (mês em andamento)" : ""}</p>
          </div>
        </header>

        <div className="px-6 py-5">
          {/* 1. Visão executiva */}
          <section>
            <SectionTitle n="1" title="Visão executiva" />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Kpi label="Hospedagens" value={String(hospedagens)} hint={`${diarias} diárias`} />
              <Kpi label="Ocupação" value={ocupacao === null ? "—" : `${ocupacao.toFixed(0)}%`} hint={`base: ${totAcom} acomodações × ${baseDias}d`} />
              <Kpi label="ADR" value={fmtMoeda(adr)} hint="diária média" />
              <Kpi label="RevPAR" value={fmtMoeda(revpar)} hint="receita por acomodação" />
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Kpi label="Faturado" value={fmtMoeda(faturado)} hint="reservas finalizadas" tone="strong" />
              <Kpi label="Consumos" value={fmtMoeda(totalConsumo)} hint="frigobar/etc." />
              <Kpi label="Despesas" value={fmtMoeda(totalDespesas)} hint={`${despesas.length} lançamentos`} tone="warn" />
              <Kpi label="Resultado" value={fmtMoeda(resultado)} hint={margem === null ? "sem receita" : `margem ${margem.toFixed(0)}%`} tone={resultado >= 0 ? "good" : "warn"} />
            </div>
            <p className="mt-2 text-[10px] text-pine-600">
              Recebido no mês: <strong>{fmtMoeda(recebido)}</strong> · A receber: <strong>{fmtMoeda(aReceber)}</strong> · Ticket médio: <strong>{fmtMoeda(ticketMedio)}</strong> · Cancelamentos no mês: <strong>{canceladas} de {criadas.length}</strong>{taxaCanc !== null ? ` (${taxaCanc.toFixed(0)}%)` : ""}.
            </p>
          </section>

          {/* 2. DRE enxuto */}
          <section className="mt-5 break-inside-avoid">
            <SectionTitle n="2" title="DRE enxuto do mês" />
            <table className="w-full text-[12px]">
              <tbody>
                <DRELine label="Receita de hospedagens" value={faturado} />
                <DRELine label="(+) Consumos (frigobar e outros)" value={totalConsumo} />
                <DRELine label="= Receita total" value={receitaTotal} strong />
                <DRELine label="(−) Despesas do mês" value={-totalDespesas} />
                <DRELine label="= Resultado" value={resultado} strong good={resultado >= 0} />
              </tbody>
            </table>
            {despCats.length > 0 && (
              <div className="mt-3">
                <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-pine-600">Despesas por categoria</p>
                <ul className="space-y-1">
                  {despCats.map(([cat, v]) => (
                    <li key={cat} className="grid grid-cols-[1fr_auto] items-center gap-2">
                      <div className="flex items-center gap-2">
                        <div className="h-2.5 rounded-full bg-brass-500" style={{ width: `${Math.max(4, (v / maxCat) * 180)}px` }} />
                        <span className="text-[11px] text-pine-900">{cat}</span>
                      </div>
                      <span className="text-[11px] font-semibold tabular-nums">{fmtMoeda(v)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {chartFormas.length > 0 && (
              <p className="mt-2 text-[10px] text-pine-600">
                Recebido por forma: {chartFormas.map((f) => `${f.nome} ${fmtMoeda(f.total)}`).join(" · ")}.
              </p>
            )}
          </section>

          {/* 3. Comercial */}
          <section className="mt-5 break-inside-avoid">
            <SectionTitle n="3" title="Comercial e canais" />
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-pine-600">Ranking de acomodações (por faturado)</p>
                {ranking.length === 0 ? (
                  <Empty />
                ) : (
                  <ol className="divide-y divide-pine-100 text-[11px]">
                    {ranking.map((r, i) => (
                      <li key={r.nome + i} className="flex items-center justify-between gap-2 py-1">
                        <span><span className="mr-1.5 inline-block w-5 text-right font-bold text-pine-400">{i + 1}.</span>{r.nome} <span className="text-pine-500">({r.estadias}×)</span></span>
                        <span className="font-semibold tabular-nums">{fmtMoeda(r.faturado)}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
              <div>
                <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-pine-600">Canais de origem</p>
                {canais.length === 0 ? (
                  <Empty />
                ) : (
                  <>
                    <ul className="divide-y divide-pine-100 text-[11px]">
                      {canais.map((c) => (
                        <li key={c.nome} className="flex items-center justify-between gap-2 py-1">
                          <span>{c.nome} <span className="text-pine-500">({c.estadias}×)</span></span>
                          <span className="font-semibold tabular-nums">{fmtMoeda(c.faturado)}{totCanais > 0 ? ` · ${Math.round((c.faturado / totCanais) * 100)}%` : ""}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </div>
          </section>

          {/* 4. Experiência (NPS) e base VIP */}
          <section className="mt-5 break-inside-avoid">
            <SectionTitle n="4" title="Experiência e fidelização" />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Kpi label="NPS do mês" value={npsIdx === null ? "—" : String(npsIdx)} hint={npsResp === 0 ? "sem respostas no período" : `${npsResp} resposta(s)`} tone={npsIdx === null ? undefined : npsIdx >= 50 ? "good" : npsIdx >= 0 ? undefined : "warn"} />
              <Kpi label="Promotores (9–10)" value={String(promotoras)} hint="pedem Google" tone="good" />
              <Kpi label="Neutros (7–8)" value={String(neutras)} hint="atenção" />
              <Kpi label="Detratores (0–6)" value={String(detratoras)} hint="ligar pessoalmente" tone={detratoras > 0 ? "warn" : undefined} />
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-[10px] text-pine-600">
              <Crown size={12} className="text-brass-600" /> Base histórica: <strong>{freq.size}</strong> hóspede(s) único(s) com check-out · <strong>{hospedesVip}</strong> VIP (≥ {vipMin} estadias).
            </p>
          </section>

          {/* 5. Pendências e últimos checkouts */}
          <section className="mt-5 break-inside-avoid">
            <SectionTitle n="5" title="Pendências e entregas do mês" />
            <ul className="grid grid-cols-1 gap-1.5 text-[11px] sm:grid-cols-2">
              <Pendencia ok={aReceber === 0} text={aReceber === 0 ? "Sem saldo a receber de reservas finalizadas" : `${fmtMoeda(aReceber)} a receber (reservas finalizadas)`} />
              <Pendencia ok={detratoras === 0} text={detratoras === 0 ? "Nenhum detrator no mês" : `${detratoras} detrator(es) — contatar pessoalmente`} />
              <Pendencia ok={totalDespesas > 0 || despesas.length > 0} text={despesas.length > 0 ? `${despesas.length} despesa(s) lançada(s) no mês` : "Nenhuma despesa lançada — conferir se faltam lançamentos"} />
              <Pendencia ok={isMesAtual ? !isMesAtual : true} text={isMesAtual ? "Mês em andamento — numere-se novamente após o fechamento" : "Mês fechado para análise"} />
            </ul>
            {rows.length > 0 && (
              <>
                <p className="mb-1 mt-3 text-[10px] font-bold uppercase tracking-widest text-pine-600">Últimos check-outs do mês</p>
                <table className="w-full text-[10px]">
                  <thead className="text-left text-pine-500">
                    <tr><th className="py-0.5 pr-2">#</th><th className="pr-2">Hóspede</th><th className="pr-2">Acomodação</th><th className="pr-2">Check-out</th><th className="text-right">Total</th></tr>
                  </thead>
                  <tbody>
                    {recentes.map((r) => (
                      <tr key={r.id} className="border-t border-pine-100">
                        <td className="py-0.5 pr-2 text-pine-500">#{r.id}</td>
                        <td className="pr-2">{r.clientes?.nome ?? "—"}</td>
                        <td className="pr-2">{r.acomodacoes?.nome ?? "—"}</td>
                        <td className="pr-2">{fmtData(r.checkout)}</td>
                        <td className="text-right font-semibold tabular-nums">{fmtMoeda(r.valor_total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </section>

          <footer className="mt-6 border-t border-pine-100 pt-3 text-[9px] text-pine-500">
            Gerado em {new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} · {estabelecimentoNome} · Competência {compLabel} · Documento interno de gestão.
            Em caso de divergência, vale o que estiver registrado no sistema (Reservas, Financeiro, Auditoria).
          </footer>
        </div>
      </article>
      <p className="mt-2 text-center text-[10px] text-pine-500 print:hidden">
        Use o botão “Imprimir” (Ctrl/Cmd + P) e escolha “Salvar como PDF” para gerar o arquivo.
      </p>
    </div>
  );
}

function SectionTitle({ n, title }: { n: string; title: string }) {
  return (
    <h2 className="mb-2 flex items-center gap-2 border-b border-pine-200 pb-1 font-display text-[13px] font-bold uppercase tracking-widest text-pine-900">
      <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-pine-800 text-[10px] font-bold text-cream">{n}</span>
      {title}
    </h2>
  );
}

function Kpi({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "strong" | "good" | "warn" }) {
  const color = tone === "good" ? "text-emerald-800" : tone === "warn" ? "text-red-700" : "text-pine-950";
  return (
    <div className="rounded-xl border border-pine-100 bg-cream px-3 py-2">
      <p className="text-[9px] font-bold uppercase tracking-widest text-pine-600">{label}</p>
      <p className={`mt-0.5 font-display text-base font-bold tabular-nums ${tone === "strong" ? "text-pine-950 underline decoration-brass-400 decoration-2 underline-offset-2" : color}`}>{value}</p>
      {hint && <p className="mt-0.5 text-[8.5px] leading-tight text-pine-500">{hint}</p>}
    </div>
  );
}

function DRELine({ label, value, strong, good }: { label: string; value: number; strong?: boolean; good?: boolean }) {
  const abs = Math.abs(value);
  const sign = value < 0 ? "− " : "";
  const cls = strong
    ? `border-t border-pine-200 pt-1 font-bold ${good === undefined ? "text-pine-950" : good ? "text-emerald-800" : "text-red-700"}`
    : "text-pine-800";
  return (
    <tr>
      <td className={`py-1 ${cls}`}>{label}</td>
      <td className={`py-1 text-right tabular-nums ${cls}`}>{sign}{fmtMoeda(abs)}</td>
    </tr>
  );
}

function Pendencia({ ok, text }: { ok: boolean; text: string }) {
  return (
    <li className={`flex items-start gap-1.5 rounded-lg border px-2 py-1.5 ${ok ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-amber-200 bg-amber-50 text-amber-900"}`}>
      <span aria-hidden>{ok ? "✓" : "!"}</span>
      <span>{text}</span>
    </li>
  );
}

function Empty() {
  return <p className="text-[11px] italic text-pine-400">Sem dados no período.</p>;
}
