import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { hojeISO, diffDias } from "@/lib/utils";

export const dynamic = "force-dynamic";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
// Rate limit ingênuo em memória (melhor esforço em serverless; suficiente como freio extra)
const hits = new Map<string, number[]>();
const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_MAX = 8;
const rateLimited = (ip: string) => {
  const now = Date.now();
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > RATE_MAX;
};

/**
 * Reserva pública pelo site. Link de capacidade (precheckin_token) devolve a
 * confirmação; PIX é oferecido na página de obrigado (se MERCADOPAGO_ACCESS_TOKEN configurado).
 */
export async function POST(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const supabase = createClient(url, service, { auth: { persistSession: false } });

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Pedido inválido." }, { status: 400 });
  }

  // Honeypot: robôs recebem ok sem reservar nada
  if (String(body?.empresa ?? "").trim() !== "") {
    return NextResponse.json({ ok: true, token: null, message: "Recebido. A recepção confirmará sua reserva." });
  }
  const ip = (request.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  if (rateLimited(ip)) {
    return NextResponse.json({ ok: false, message: "Muitos pedidos em pouco tempo. Tente novamente em 1 hora." }, { status: 429 });
  }

  const s = (v: unknown, max = 120) => String(v ?? "").trim().slice(0, max);
  const checkin = s(body?.checkin, 10);
  const checkout = s(body?.checkout, 10);
  const acomodacao_id = Number(body?.acomodacao_id);
  const nome = s(body?.nome, 120);
  const celular = s(body?.celular, 20);
  const telefone = s(body?.telefone, 20);
  const cpf = s(body?.cpf, 14);
  const email = s(body?.email, 120);
  const observacoes = s(body?.observacoes, 500);

  if (!DATE_RE.test(checkin) || !DATE_RE.test(checkout)) {
    return NextResponse.json({ ok: false, message: "Datas inválidas." }, { status: 400 });
  }
  if (checkin < hojeISO()) {
    return NextResponse.json({ ok: false, message: "Check-in não pode ser no passado." }, { status: 400 });
  }
  const diarias = diffDias(checkin, checkout);
  if (diarias <= 0) return NextResponse.json({ ok: false, message: "Check-out deve ser posterior ao check-in." }, { status: 400 });
  if (diarias > 60) return NextResponse.json({ ok: false, message: "Estadias acima de 60 diárias devem ser tratadas diretamente com a recepção." }, { status: 400 });
  if (!Number.isFinite(acomodacao_id) || acomodacao_id <= 0) return NextResponse.json({ ok: false, message: "Escolha uma acomodação." }, { status: 400 });
  if (nome.length < 3) return NextResponse.json({ ok: false, message: "Informe seu nome." }, { status: 400 });
  if (celular.replace(/\D/g, "").length < 10) return NextResponse.json({ ok: false, message: "Informe um celular/WhatsApp válido com DDD." }, { status: 400 });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ ok: false, message: "E-mail inválido." }, { status: 400 });

  // acomodação ativa + situação operacional
  const { data: ac } = await supabase.from("acomodacoes").select("id, nome, valor_diaria, ativo").eq("id", acomodacao_id).maybeSingle();
  if (!ac || ac.ativo === false) return NextResponse.json({ ok: false, message: "Acomodação indisponível." }, { status: 404 });
  const sitRes = await supabase.from("acomodacoes").select("situacao").eq("id", acomodacao_id).maybeSingle();
  if (!sitRes.error && sitRes.data?.situacao && String(sitRes.data.situacao) !== "disponivel") {
    return NextResponse.json({ ok: false, message: "Essa acomodação está em limpeza/manutenção no momento." }, { status: 409 });
  }

  // conflito de datas (mesmo critério do sistema interno)
  const { data: conflitos } = await supabase
    .from("reservas")
    .select("id")
    .eq("acomodacao_id", acomodacao_id)
    .in("status", ["reservada", "checkin"])
    .lt("checkin", checkout)
    .gt("checkout", checkin)
    .limit(1);
  if (conflitos && conflitos.length > 0) {
    return NextResponse.json({ ok: false, message: "Ops — essa acomodação acabou de ser reservada para o período. Escolha outra, por favor." }, { status: 409 });
  }

  // hóspede: reaproveita cadastro por CPF/celular/e-mail; senão cria mínimo
  const onlyDigitsOrNull = (v?: string | null) => (v ? v.replace(/\D/g, "") : null);
  let clienteId: number | null = null;
  const cpfDigits = cpf.replace(/\D/g, "");
  const celDigits = celular.replace(/\D/g, "");
  // base pequena (pousada): filtra em JS pelos dígitos para casar formatos variados ("123.456.789-00" etc.)
  const { data: candidatos } = await supabase.from("clientes").select("id, cpf, celular, email").limit(2000);
  const lista = (candidatos || []) as any[];
  const eq = (a?: string | null, b?: string) => !!a && !!b && a.replace(/\D/g, "").endsWith(b.slice(-9));
  clienteId =
    (cpfDigits.length >= 11 && (lista.find((c) => (onlyDigitsOrNull(c.cpf) ?? "").endsWith(cpfDigits.slice(-11)))?.id ?? null)) ||
    (lista.find((c) => c.celular && eq(String(c.celular), celDigits))?.id ?? null) ||
    (email ? (lista.find((c) => String(c.email ?? "").toLowerCase() === email.toLowerCase())?.id ?? null) : null);
  if (!clienteId) {
    const { data: nc, error: ncErr } = await supabase
      .from("clientes")
      .insert({ nome, cpf: cpf || null, celular, telefone: telefone || null, email: email ? email.toLowerCase() : null, ativo: true })
      .select("id")
      .single();
    if (ncErr) return NextResponse.json({ ok: false, message: "Não foi possível cadastrar seus dados. Tente novamente." }, { status: 500 });
    clienteId = nc.id;
  }

  const valor_total = Number((diarias * Number(ac.valor_diaria)).toFixed(2));
  // canal (migration 0004): 'site'
  const canalProbe = await supabase.from("reservas").select("canal").limit(1);
  const marca = `[Site] Reserva pedida pelo site em ${new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}`;
  const { data: nova, error: rErr } = await supabase
    .from("reservas")
    .insert({
      acomodacao_id, cliente_id: clienteId, checkin, checkout, diarias,
      valor_total, valor_pago: 0, status: "reservada",
      observacoes: observacoes ? `${marca} — Obs: ${observacoes}` : marca,
      ...(canalProbe.error ? {} : { canal: "site" }),
    })
    .select("id, precheckin_token")
    .single();
  if (rErr) return NextResponse.json({ ok: false, message: "Não foi possível registrar a reserva. Tente novamente." }, { status: 500 });

  // auditoria (não bloqueia o pedido)
  await supabase.from("logs").insert({ user_id: null, acao: "cadastro", tabela: "reservas", descricao: `Reserva #${nova.id} pelo site (${ac.nome}, ${checkin} → ${checkout})` });

  return NextResponse.json({ ok: true, id: nova.id, token: nova.precheckin_token, total: valor_total, diarias, acomodacao: ac.nome });
}
