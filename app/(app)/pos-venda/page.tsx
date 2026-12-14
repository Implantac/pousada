import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { PageHeader, Banner, StatCard } from "@/components/ui";
import { fmtData, hojeISO, diffDias } from "@/lib/utils";
import { renderTemplate } from "@/lib/posVenda";
import { whatsappLink } from "@/lib/whatsapp";
import CopyLink from "@/components/CopyLink";
import { headers } from "next/headers";
import { HeartHandshake, MessageCircle, Crown, Star, Meh, TriangleAlert, BedDouble, FileDown } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function PosVendaPage(props: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const searchParams = await props.searchParams;
  const supabase = await supabaseServer();
  const hoje = hojeISO();
  const d45 = new Date(Date.now() - 45 * 864e5).toISOString().slice(0, 10);
  const d180 = new Date(Date.now() - 180 * 864e5).toISOString().slice(0, 10);

  const [tplRes, estRes, co45, allCheckouts, npsAll, futuras] = await Promise.all([
    supabase.from("pos_venda_templates").select("chave, corpo, ativo"),
    supabase.from("estabelecimento").select("celular, telefone, google_review_url, vip_min_estadias").limit(1).maybeSingle(),
    supabase.from("reservas")
      .select("id, checkin, checkout, valor_total, precheckin_token, cliente_id, acomodacoes(nome), clientes(nome, celular, telefone)")
      .eq("status", "checkout").gte("checkout", d45).order("checkout", { ascending: false }),
    supabase.from("reservas").select("cliente_id, checkout").eq("status", "checkout"),
    supabase.from("nps_respostas").select("reserva_id, nota, comentario, created_at"),
    supabase.from("reservas").select("cliente_id").in("status", ["reservada", "checkin"]).gte("checkin", hoje),
  ]);

  const tabelasOk = !tplRes.error && !estRes.error && !npsAll.error;
  const templates = new Map(((tplRes.data || []) as any[]).map((t) => [t.chave, t]));
  const tpl = (chave: string) => (templates.get(chave)?.ativo === false ? null : templates.get(chave)?.corpo ?? null);
  const est: any = estRes.data ?? {};
  const vipMin = Number(est?.vip_min_estadias ?? 3);

  // contagens VIP por cliente (checkouts no histórico)
  const checkoutCount = new Map<number, number>();
  for (const r of (allCheckouts.data || []) as any[]) {
    if (r.cliente_id) checkoutCount.set(r.cliente_id, (checkoutCount.get(r.cliente_id) || 0) + 1);
  }
  // clientes sem reserva futura (para reativação)
  const comFutura = new Set(((futuras.data || []) as any[]).map((r) => r.cliente_id));

  // NPS
  const npsRespostas = (npsAll.data || []) as any[];
  const notas = npsRespostas.map((n) => Number(n.nota));
  const media = notas.length ? notas.reduce((a, b) => a + b, 0) / notas.length : null;
  const promotores = notas.length ? notas.filter((n) => n >= 9).length : 0;
  const detratores = notas.length ? notas.filter((n) => n <= 6).length : 0;
  const npsIdx = notas.length ? Math.round(((promotores - detratores) / notas.length) * 100) : null;
  const npsByReserva = new Map<number, any>(npsRespostas.map((n) => [n.reserva_id, n]));

  // lista de ações de checkout recente
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "pousada-sossego.vercel.app";
  const proto = h.get("x-forwarded-proto") ?? "https";
  const base = `${proto}://${host}`;
  const _foneEst = est?.celular || est?.telefone;
  const hojeFmt = fmtData(hoje);

  const cards = (co45.data || []) as any[];
  const checkinsDoMesSemNps = cards.filter((r) => r.cliente_id && !npsByReserva.get(r.id));

  // reativação: clientes cuja última estadia foi há 180+ dias e sem reserva futura
  const ultPorCliente = new Map<number, { data: string; nome: string; celular: string | null; telefone: string | null }>();
  for (const r of (allCheckouts.data || []) as any[]) {
    if (!r.cliente_id) continue;
    const ant = ultPorCliente.get(r.cliente_id);
    if (!ant || String(r.checkout) > ant.data) ultPorCliente.set(r.cliente_id, { data: String(r.checkout), nome: "", celular: null, telefone: null });
  }
  // precisamos dos dados de contato — busca em lote
  const idsAntigos = [...ultPorCliente.entries()].filter(([id, v]) => v.data <= d180 && !comFutura.has(id)).map(([id]) => id);
  const contatoRes = idsAntigos.length
    ? await supabase.from("clientes").select("id, nome, celular, telefone").in("id", idsAntigos.slice(0, 300))
    : { data: [] as any[] };
  const reativaveis = ((contatoRes.data || []) as any[]).map((c) => ({ ...c, ultima: ultPorCliente.get(c.id)?.data })).filter((c) => c.ultima).sort((a, b) => String(a.ultima).localeCompare(String(b.ultima)));

  const linkNps = (token: string) => `${base}/nps/${token}`;
  const msgAgradec = (r: any) => renderTemplate(tpl("agradecimento") ?? "Olá, {{primeiro_nome}}! Obrigado pela estadia na Pousada do Sossego.", {
    nome: r.clientes?.nome, ultima_estada: r.checkout ? fmtData(r.checkout) : hojeFmt, acomodacao: r.acomodacoes?.nome, link_nps: r.precheckin_token ? linkNps(r.precheckin_token) : "",
  });
  const msgNps = (r: any) => renderTemplate(tpl("nps") ?? "Olá, {{primeiro_nome}}! Pode dar uma nota de 0 a 10 para sua estadia? {{link_nps}}", {
    nome: r.clientes?.nome, ultima_estada: r.checkout ? fmtData(r.checkout) : hojeFmt, acomodacao: r.acomodacoes?.nome, link_nps: r.precheckin_token ? linkNps(r.precheckin_token) : "",
  });
  const msgReativa = (c: any) => renderTemplate(tpl("reativacao") ?? "Olá, {{primeiro_nome}}! Faz tempo que você não vem. Que tal voltar?", {
    nome: c.nome, ultima_estada: c.ultima ? fmtData(c.ultima) : "",
  });

  if (!tabelasOk) {
    return (
      <>
        <PageHeader title="Pós-venda" subtitle="Agradar, ouvir e trazer de volta" />
        <Banner searchParams={searchParams} />
        <div className="card p-6 text-sm text-amber-800">Rode a migration <code>0010_pos_venda.sql</code> no SQL Editor do Supabase para ativar o pós-venda.</div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Pós-venda"
        subtitle="Agradeça, escute o NPS e reative quem não volta"
        actions={<div className="flex items-center gap-3"><a href="/api/relatorio?tipo=nps" className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-pine-700 hover:underline" title="Baixar todas as respostas NPS em CSV"><FileDown size={13} /> Exportar NPS (CSV)</a><Link href="/configuracoes" className="text-[11px] font-semibold text-pine-700 hover:underline">Editar templates e Google →</Link></div>}
      />
      <Banner searchParams={searchParams} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard label="NPS (geral)" value={<span className="text-xl">{npsIdx === null ? "—" : npsIdx}</span>} hint={media === null ? "sem respostas ainda" : `${notas.length} resposta(s) · nota média ${media.toFixed(1)}`} icon={<HeartHandshake size={18} />} />
        <StatCard label="Promotores (9–10)" value={<span className="text-xl text-emerald-700">{promotores}</span>} hint="prontos para indicar/avaliar no Google" icon={<Star size={18} />} />
        <StatCard label="Detratores (0–6)" value={<span className="text-xl text-red-700">{detratores}</span>} hint="acompanhar de perto" icon={<TriangleAlert size={18} />} />
        <StatCard label="Sem avaliação (45d)" value={<span className="text-xl text-amber-700">{checkinsDoMesSemNps.length}</span>} hint="checkout recente ainda sem NPS" icon={<Meh size={18} />} />
      </div>

      {/* Ações de hoje: checkout recente */}
      <section className="card mt-6 overflow-hidden">
        <div className="border-b border-pine-100 px-5 py-3"><h2 className="font-display text-base font-semibold text-pine-950">Check-outs dos últimos 45 dias ({cards.length})</h2></div>
        {cards.length === 0 ? (
          <p className="p-6 text-sm text-pine-600/70">Nenhum check-out recente. Quando os hóspedes saírem, as ações de agradecimento aparecem aqui.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <thead className="bg-pine-100/50"><tr><th className="th">Checkout</th><th className="th">Hóspede</th><th className="th">Acomodação</th><th className="th">NPS</th><th className="th">Ações</th></tr></thead>
              <tbody className="divide-y divide-pine-100">
                {cards.map((r) => {
                  const resp = npsByReserva.get(r.id);
                  const cel = r.clientes?.celular || r.clientes?.telefone;
                  const nome = r.clientes?.nome ?? "hóspede";
                  const vip = (checkoutCount.get(r.cliente_id) ?? 0) >= vipMin;
                  const waA = whatsappLink(cel, msgAgradec(r));
                  const waN = whatsappLink(cel, msgNps(r));
                  return (
                    <tr key={r.id} className="hover:bg-[#F4F8F5]">
                      <td className="td">{fmtData(r.checkout)}</td>
                      <td className="td"><span className="font-semibold text-pine-950">{nome}</span>{vip && <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-800"><Crown size={9} /> VIP</span>}</td>
                      <td className="td">{r.acomodacoes?.nome ?? "—"}</td>
                      <td className="td">
                        {resp ? (
                          <span className={`badge ${Number(resp.nota) >= 9 ? "bg-emerald-100 text-emerald-800" : Number(resp.nota) >= 7 ? "bg-pine-100 text-pine-800" : "bg-red-100 text-red-800"}`}>{resp.nota}/10{resp.nota <= 6 ? " ⚠" : ""}</span>
                        ) : (
                          r.precheckin_token ? <CopyLink url={linkNps(r.precheckin_token)} /> : <span className="text-[10px] text-pine-500">sem token</span>
                        )}
                      </td>
                      <td className="td whitespace-nowrap">
                        <div className="flex flex-wrap items-center gap-1">
                          {waA && <a href={waA} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-800 hover:bg-emerald-100"><MessageCircle size={11} /> Agradecer</a>}
                          {!resp && waN && <a href={waN} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-brass-300 bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-800 hover:bg-amber-100"><MessageCircle size={11} /> Pedir NPS</a>}
                          {est?.google_review_url && Number(resp?.nota ?? 0) >= 9 && <a href={est.google_review_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-pine-200 bg-pine-50 px-2 py-1 text-[10px] font-semibold text-pine-800 hover:bg-pine-100"><Star size={11} /> Google</a>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Reengajamento */}
      <section className="card mt-6 overflow-hidden">
        <div className="border-b border-pine-100 px-5 py-3">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-pine-950"><BedDouble size={17} className="text-brass-500" /> Reengajar quem não volta ({reativaveis.length})</h2>
          <p className="text-[11px] text-pine-600/80">Última estadia há 180+ dias e nenhuma reserva futura — convite com uma frase e o 1 toque no WhatsApp.</p>
        </div>
        {reativaveis.length === 0 ? (
          <p className="p-6 text-sm text-pine-600/70">Nenhum hóspede dormente por enquanto. Conforme a base crescer, esta lista fica mais útil.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px]">
              <thead className="bg-pine-100/50"><tr><th className="th">Hóspede</th><th className="th">Última estada</th><th className="th">Estadias</th><th className="th">Ação</th></tr></thead>
              <tbody className="divide-y divide-pine-100">
                {reativaveis.slice(0, 80).map((c: any) => {
                  const n = checkoutCount.get(c.id) ?? 0;
                  const vip = n >= vipMin;
                  const cel = c.celular || c.telefone;
                  const wa = whatsappLink(cel, msgReativa(c));
                  return (
                    <tr key={c.id} className="hover:bg-[#F4F8F5]">
                      <td className="td"><span className="font-semibold text-pine-950">{c.nome}</span>{vip && <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-800"><Crown size={9} /> VIP</span>}</td>
                      <td className="td">{c.ultima ? fmtData(c.ultima) : "—"} <span className="text-[10px] text-pine-500">({diffDias(String(c.ultima), hoje)}d)</span></td>
                      <td className="td">{n}</td>
                      <td className="td whitespace-nowrap">{wa ? <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-800 hover:bg-emerald-100"><MessageCircle size={11} /> Chamar no WhatsApp</a> : <span className="text-[10px] text-pine-500">sem telefone</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Comentários NPS recentes */}
      {npsRespostas.filter((n) => n.comentario).length > 0 && (
        <section className="card mt-6 p-5">
          <h2 className="font-display text-base font-semibold text-pine-950">Comentários recentes</h2>
          <ul className="mt-2 space-y-2">
            {npsRespostas.filter((n) => n.comentario).slice(0, 10).map((n, i) => (
              <li key={i} className="rounded-xl border border-pine-100 bg-cream px-4 py-2.5 text-sm">
                <span className={`mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-white ${Number(n.nota) >= 9 ? "bg-emerald-600" : Number(n.nota) >= 7 ? "bg-pine-600" : "bg-red-600"}`}>{n.nota}</span>
                {n.comentario}
                <span className="ml-2 text-[10px] text-pine-500">— reserva NPS #{n.reserva_id ?? "?"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
