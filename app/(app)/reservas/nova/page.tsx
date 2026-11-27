import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { PageHeader, Banner, Field } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import ReservaEstimator from "@/components/ReservaEstimator";
import { saveReserva } from "../../actions";

import { ArrowLeft } from "lucide-react";
import { hojeISO } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function NovaReservaPage({ searchParams }: { searchParams: { ok?: string; erro?: string } }) {
  const supabase = supabaseServer();
  const [{ data: acomodacoes }, { data: clientes }, { data: formas }] = await Promise.all([
    supabase.from("acomodacoes").select("id, nome, valor_diaria, capacidade").eq("ativo", true).order("numero"),
    supabase.from("clientes").select("id, nome, cpf").eq("ativo", true).order("nome").limit(500),
    supabase.from("formas_pagamento").select("id, nome").eq("ativo", true).order("id"),
  ]);

  return (
    <>
      <PageHeader
        title="Nova reserva"
        subtitle="Diárias e valor total são calculados automaticamente"
        actions={<Link href="/reservas" className="btn-ghost"><ArrowLeft size={16} /> Voltar</Link>}
      />
      <Banner searchParams={searchParams} />

      <form id="form-nova-reserva" action={saveReserva} className="card max-w-3xl space-y-4 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Acomodação *">
            <select id="acomodacao_id" name="acomodacao_id" required className="input" defaultValue="">
              <option value="" disabled>Selecione…</option>
              {(acomodacoes || []).map((a: any) => (
                <option key={a.id} value={a.id} data-valor={a.valor_diaria}>{a.nome} — {Number(a.valor_diaria).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}/diária</option>
              ))}
            </select>
          </Field>
          <Field label={<span>Hóspede <a href="/clientes" target="_blank" rel="noreferrer" className="ml-1 text-[10px] font-semibold text-brass-600 underline-offset-2 hover:underline" title="Abre o cadastro em nova aba — seu formulário aqui fica preservado">+ novo hóspede</a></span>}>
            <select name="cliente_id" className="input" defaultValue="">
              <option value="">Cliente avulso / não cadastrado</option>
              {(clientes || []).map((c: any) => (
                <option key={c.id} value={c.id}>{c.nome}{c.cpf ? ` — ${c.cpf}` : ""}</option>
              ))}
            </select>
          </Field>
          <Field label="Check-in *">
            <input id="checkin" type="date" name="checkin" required defaultValue={hojeISO()} className="input" />
          </Field>
          <Field label="Check-out *">
            <input id="checkout" type="date" name="checkout" required className="input" />
          </Field>
          <Field label="Forma de pagamento">
            <select name="forma_pagamento_id" className="input" defaultValue="">
              <option value="">A definir no check-out</option>
              {(formas || []).map((f: any) => <option key={f.id} value={f.id}>{f.nome}</option>)}
            </select>
          </Field>
          <Field label="Valor pago agora (R$)">
            <input name="valor_pago" inputMode="decimal" placeholder="0,00" className="input" />
          </Field>
          <Field label="Canal de origem">
            <select name="canal" className="input" defaultValue="">
              <option value="">Não informado</option>
              <option value="Direto">Direto (balcão / site)</option>
              <option value="WhatsApp">WhatsApp</option>
              <option value="Telefone">Telefone</option>
              <option value="Instagram">Instagram</option>
              <option value="Google">Google</option>
              <option value="Booking.com">Booking.com</option>
              <option value="Airbnb">Airbnb</option>
              <option value="Outro">Outro</option>
            </select>
          </Field>
        </div>
        <ReservaEstimator />
        <Field label="Observações">
          <textarea name="observacoes" rows={3} className="input" placeholder="Preferências do hóspede, chegada tardia…" />
        </Field>
        <div className="flex items-center justify-between gap-3 border-t border-pine-100 pt-4">
          <p className="text-xs text-pine-600/70">O total é calculado por <strong>diárias × valor da acomodação</strong> no momento do salvamento.</p>
          <SubmitButton label="Criar reserva" className="btn-brass" />
        </div>
      </form>
    </>
  );
}
