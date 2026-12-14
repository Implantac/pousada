import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

/**
 * Cria uma preferência de Checkout Pro (Mercado Pago) para uma reserva vinda do site.
 * Requer MERCADOPAGO_ACCESS_TOKEN (Access Token de produção, mercado pago dashboard → Suas integrações).
 * O pagamento é confirmado pelo Mercado Pago; a recepção lança no sistema normalmente após conferir no painel do MP.
 */
export async function GET(request: NextRequest) {
  const token = (request.nextUrl.searchParams.get("token") ?? "").trim();
  const mpToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  const fail = (msg: string) => NextResponse.redirect(new URL(`/reservar/obrigado/${token}?erro=${msg}`, request.nextUrl.origin));
  if (!mpToken) return NextResponse.redirect(new URL(`/reservar/obrigado/${token}`, request.nextUrl.origin));

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const supabase = createClient(url, service, { auth: { persistSession: false } });
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!UUID_RE.test(token)) return fail("pix");

  const { data: r } = await supabase
    .from("reservas")
    .select("id, checkin, checkout, valor_total, acomodacoes(nome)")
    .eq("precheckin_token", token)
    .in("status", ["reservada", "checkin"])
    .maybeSingle();
  if (!r) return fail("pix");

  const base = request.nextUrl.origin;
  const preference = {
    items: [
      {
        id: `reserva-${r.id}`,
        title: `Pousada do Sossego — ${(r.acomodacoes as any)?.nome ?? "hospedagem"} (reserva #${r.id})`,
        quantity: 1,
        unit_price: Number(r.valor_total),
        currency_id: "BRL",
      },
    ],
    external_reference: String(r.id),
    back_urls: {
      success: `${base}/reservar/obrigado/${token}`,
      failure: `${base}/reservar/obrigado/${token}?erro=pix`,
      pending: `${base}/reservar/obrigado/${token}`,
    },
    auto_return: "approved",
  };
  const mp = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    headers: { Authorization: `Bearer ${mpToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(preference),
    cache: "no-store",
  });
  if (!mp.ok) {
    console.error("mercadopago preference erro:", mp.status);
    return fail("pix");
  }
  const data = (await mp.json()) as { init_point?: string };
  if (!data.init_point) return fail("pix");
  return NextResponse.redirect(data.init_point);
}
