import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createRateLimiter, clientIp } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";
const rateLimited = createRateLimiter(20); // 20 respostas/h por IP

/** Avaliação pública pós-estadia (NPS 0–10). Token = precheckin_token da reserva. */
export async function POST(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const supabase = createClient(url, service, { auth: { persistSession: false } });

  if (rateLimited(clientIp(request))) return NextResponse.json({ ok: false, message: "Muitas tentativas. Tente novamente em 1 hora." }, { status: 429 });

  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ ok: false, message: "Pedido inválido." }, { status: 400 }); }

  const token = String(body?.token ?? "").trim();
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!UUID_RE.test(token)) return NextResponse.json({ ok: false, message: "Link inválido." }, { status: 400 });

  const nota = Number(body?.nota);
  if (!Number.isInteger(nota) || nota < 0 || nota > 10) return NextResponse.json({ ok: false, message: "Nota deve ser um número de 0 a 10." }, { status: 400 });
  const comentario = String(body?.comentario ?? "").trim().slice(0, 1000);

  const { data: r } = await supabase.from("reservas").select("id, cliente_id").eq("precheckin_token", token).maybeSingle();
  if (!r) return NextResponse.json({ ok: false, message: "Reserva não encontrada." }, { status: 404 });

  const { error } = await supabase.from("nps_respostas").insert({ reserva_id: r.id, cliente_id: r.cliente_id, nota, comentario: comentario || null });
  if (error) {
    if ((error as any).code === "23505") return NextResponse.json({ ok: false, message: "Você já avaliou essa estadia. Obrigado!" }, { status: 409 });
    console.error("[nps] insert erro:", error);
    return NextResponse.json({ ok: false, message: "Não foi possível registrar a avaliação. Fale com a recepção." }, { status: 500 });
  }

  if (nota <= 6) {
    // Alerta para o dono acompanhar — fica na trilha imutável de logs, sem expor PII
    await supabase.from("logs").insert({ user_id: null, acao: "alerta", tabela: "nps_respostas", descricao: `NPS baixo (nota ${nota}) na reserva #${r.id} — acompanhar com o hóspede` });
  }
  return NextResponse.json({ ok: true, nota });
}
