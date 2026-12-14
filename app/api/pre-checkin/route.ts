import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createRateLimiter, clientIp } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";
const rateLimited = createRateLimiter(30); // pré-check-in: 30 envios/h por IP

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Pré-check-in público: o "crachá" é o token da reserva (capability link).
 * Apenas atualiza contatos/endereço do hóspede e registra a chegada prevista.
 */
export async function POST(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const supabase = createClient(url, service, { auth: { persistSession: false } });

  if (rateLimited(clientIp(request))) {
    return NextResponse.json({ ok: false, message: "Muitas tentativas em pouco tempo. Tente novamente em 1 hora." }, { status: 429 });
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Pedido inválido." }, { status: 400 });
  }

  // Honeypot: bots que preenchem o campo invisível recebem "ok" sem gravar nada
  if (String(body?.empresa ?? "").trim() !== "") {
    return NextResponse.json({ ok: true, message: "Recebido. Obrigado!" });
  }

  const token = String(body?.token ?? "").trim();
  if (!UUID_RE.test(token)) {
    return NextResponse.json({ ok: false, message: "Link inválido." }, { status: 400 });
  }

  const { data: reserva } = await supabase
    .from("reservas")
    .select("id, cliente_id, status, observacoes, precheckin_em")
    .eq("precheckin_token", token)
    .maybeSingle();
  if (!reserva) {
    return NextResponse.json({ ok: false, message: "Link não encontrado." }, { status: 404 });
  }
  if (reserva.status === "cancelada") {
    return NextResponse.json({ ok: false, message: "Esta reserva foi cancelada. Não é possível fazer pré-check-in." }, { status: 409 });
  }
  if (!reserva.cliente_id) {
    return NextResponse.json({ ok: false, message: "Reserva sem hóspede vinculado. Fale com a recepção." }, { status: 409 });
  }

  // Sanitiza/normaliza (limite de tamanho para não abusar do banco)
  const s = (v: unknown, max = 120) => String(v ?? "").trim().slice(0, max);
  const cliPayload: Record<string, string | null> = {
    cpf: s(body?.cpf, 14) || null,
    telefone: s(body?.telefone, 20) || null,
    celular: s(body?.celular, 20) || null,
    email: s(body?.email, 120) || null,
    cep: s(body?.cep, 9) || null,
    endereco: s(body?.endereco, 160) || null,
    numero: s(body?.numero, 12) || null,
    bairro: s(body?.bairro, 80) || null,
    cidade: s(body?.cidade, 80) || null,
    uf: s(body?.uf, 2).toUpperCase() || null,
  };
  if (cliPayload.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cliPayload.email)) {
    return NextResponse.json({ ok: false, message: "E-mail inválido." }, { status: 400 });
  }

  const chegada = s(body?.chegada, 5);
  const hospedes = s(body?.hospedes, 60);
  const comentarios = s(body?.comentarios, 500);

  const { error: cliErr } = await supabase.from("clientes").update(cliPayload).eq("id", reserva.cliente_id);
  if (cliErr) {
    return NextResponse.json({ ok: false, message: "Não foi possível salvar seus dados. Tente novamente." }, { status: 500 });
  }

  const trechos: string[] = [];
  if (chegada) trechos.push(`Chegada prevista: ${chegada}`);
  if (hospedes) trechos.push(`Hóspedes: ${hospedes}`);
  if (comentarios) trechos.push(`Comentário: ${comentarios}`);
  if (trechos.length) {
    const marca = `[Pré-check-in] ${trechos.join(" · ")}`;
    const atual = reserva.observacoes ? String(reserva.observacoes) : "";
    const nova = atual ? `${atual}\n${marca}` : marca;
    await supabase.from("reservas").update({ observacoes: nova }).eq("id", reserva.id);
  }

  await supabase.from("reservas").update({ precheckin_em: new Date().toISOString() }).eq("id", reserva.id);

  return NextResponse.json({ ok: true, message: "Pré-check-in recebido! Nos vemos em breve." });
}
