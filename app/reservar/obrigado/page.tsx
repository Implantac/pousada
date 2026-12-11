import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reserva recebida — Pousada do Sossego" };

export default async function ObrigadoGenericoPage(props: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await props.searchParams;
  return (
    <main className="grid min-h-screen place-items-center bg-pine-950 px-6 text-center text-cream">
      <div className="max-w-md">
        <CheckCircle2 size={44} className="mx-auto text-emerald-400" />
        <p className="mt-3 text-[10px] font-semibold uppercase tracking-[.25em] text-brass-400">Pedido recebido</p>
        <h1 className="font-display mt-1 text-2xl font-semibold">Obrigado pelo interesse!</h1>
        <p className="mt-2 text-sm text-cream/70">{erro === "pix"
          ? "Sua reserva chegou, mas não conseguimos abrir o checkout Pix. A recepção confirma por WhatsApp e o pagamento pode ser feito na chegada."
          : "A recepção confirmará sua reserva por WhatsApp em horário útil. Se não recebeu confirmação em até 1 dia útil, fale com a gente pelo WhatsApp."}</p>
        <Link href="/reservar" className="btn-brass mt-6 inline-flex">Fazer outra reserva</Link>
      </div>
    </main>
  );
}
