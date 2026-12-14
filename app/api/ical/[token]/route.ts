import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { buildBusyIcs } from "@/lib/ical";

export const dynamic = "force-dynamic";

/**
 * Feed iCal público de ocupação (SEM dados de hóspedes): DTSTART/DTEND = bloqueios.
 * Colar a URL no Booking.com/Airbnb (Extranet → Sincronizar calendários) para não
 * vender o mesmo período duas vezes. Token fica na tabela estabelecimento (migration 0008).
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const supabase = createClient(url, service, { auth: { persistSession: false } });

  const { data: est, error } = await supabase.from("estabelecimento").select("ical_token, razao_social").limit(1).maybeSingle();
  if (error || !est?.ical_token) {
    return NextResponse.json({ error: "ical indisponível — rode a migration 0008 no Supabase." }, { status: 404 });
  }
  if (String(est.ical_token) !== String(token)) {
    return NextResponse.json({ error: "token inválido" }, { status: 403 });
  }

  const { data: reservas } = await supabase
    .from("reservas")
    .select("id, checkin, checkout")
    .neq("status", "cancelada")
    .gte("checkout", new Date(Date.now() - 30 * 864e5).toLocaleDateString("sv-SE"))
    .order("checkin");

  const ics = buildBusyIcs((reservas || []) as any[], est.razao_social ?? "Pousada do Sossego");
  return new NextResponse(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="pousada-sossego.ics"',
      "Cache-Control": "no-store",
    },
  });
}
