"use client";
import { useActionState } from "react";
import { useEffect, useState } from "react";
import Link from "next/link";
import { novaReservaAction } from "@/app/(app)/actions";
import { Field } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import ReservaEstimator from "@/components/ReservaEstimator";
import QuickClienteModal from "@/components/QuickClienteModal";
import { CheckCircle2, AlertCircle, RotateCcw, UserPlus } from "lucide-react";

type Opt = { id: number; nome: string; cpf?: string | null; valor_diaria?: number; capacidade?: number };
type TarifaDTO = { id: number; acomodacao_id: number | null; nome: string; de: string; ate: string; valor_diaria: number; ativo: boolean };
type ActionState = { ok?: string; erro?: string };

/** Formulário de nova reserva que NÃO perde o que foi digitado em caso de erro (useActionState). */
export default function NovaReservaForm({
  acomodacoes,
  clientes,
  formas,
  hoje,
  tarifas = [],
}: {
  acomodacoes: Opt[];
  clientes: Opt[];
  formas: { id: number; nome: string }[];
  hoje: string;
  tarifas?: TarifaDTO[];
}) {
  const [formKey, setFormKey] = useState(0);
  const [modalAberto, setModalAberto] = useState(false);
  const [extraClientes, setExtraClientes] = useState<Opt[]>([]);
  const [clienteSelecionado, setClienteSelecionado] = useState("");
  const [state, formAction] = useActionState<ActionState, FormData>(novaReservaAction as any, {});
  const clientesCompleto = [...clientes, ...extraClientes].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  function handleClienteCriado(cliente: Opt) {
    setExtraClientes((prev) => (prev.some((c) => c.id === cliente.id) ? prev : [...prev, cliente]));
    setClienteSelecionado(String(cliente.id));
    setModalAberto(false);
  }

  // limpa o formulário após sucesso (key remount zera os campos não controlados)
  useEffect(() => {
    if (state?.ok) setFormKey((k) => k + 1);
  }, [state?.ok]);

  return (
    <>
      {state?.erro && (
        <div role="alert" className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-800">
          <AlertCircle size={18} /> {state.erro}
        </div>
      )}
      {state?.ok && (
        <div role="status" className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          <span className="flex items-center gap-2"><CheckCircle2 size={18} /> {state.ok}</span>
          <Link href="/reservas" className="font-semibold underline underline-offset-2 hover:text-emerald-900">Ver reservas</Link>
        </div>
      )}
      <form key={formKey} id="form-nova-reserva" action={formAction} className="card max-w-3xl space-y-4 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Acomodação *">
            <select id="acomodacao_id" name="acomodacao_id" required className="input" defaultValue="">
              <option value="" disabled>Selecione…</option>
              {acomodacoes.map((a) => (
                <option key={a.id} value={a.id} data-valor={a.valor_diaria}>{a.nome} — {Number(a.valor_diaria).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}/diária</option>
              ))}
            </select>
          </Field>
          <Field label={
            <span className="flex items-center justify-between gap-2">
              Hóspede
              <button
                type="button"
                onClick={() => setModalAberto(true)}
                className="inline-flex items-center gap-1 rounded-md text-[10px] font-bold uppercase tracking-[.14em] text-brass-600 underline-offset-2 outline-none transition hover:text-brass-600 hover:underline focus-visible:ring-2 focus-visible:ring-brass-500"
                title="Cadastra sem sair da reserva — os campos já digitados ficam preservados"
              >
                <UserPlus size={12} /> Novo hóspede
              </button>
            </span>
          }>
            <select name="cliente_id" className="input" value={clienteSelecionado} onChange={(e) => setClienteSelecionado(e.target.value)}>
              <option value="">Cliente avulso / não cadastrado</option>
              {clientesCompleto.map((c) => (
                <option key={c.id} value={c.id}>{c.nome}{c.cpf ? ` — ${c.cpf}` : ""}</option>
              ))}
            </select>
          </Field>
          <Field label="Check-in *">
            <input id="checkin" type="date" name="checkin" required defaultValue={hoje} className="input" />
          </Field>
          <Field label="Check-out *">
            <input id="checkout" type="date" name="checkout" required className="input" />
          </Field>
          <Field label="Forma de pagamento">
            <select name="forma_pagamento_id" className="input" defaultValue="">
              <option value="">A definir no check-out</option>
              {formas.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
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
        <ReservaEstimator tarifas={tarifas} />
        <Field label="Observações">
          <textarea name="observacoes" rows={3} className="input" placeholder="Preferências do hóspede, chegada tardia…" />
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-pine-100 pt-4">
          <p className="text-xs text-pine-600/70">O total é calculado por <strong>diárias × valor da acomodação</strong> no momento do salvamento. <span className="inline-flex items-center gap-1"><RotateCcw size={11} /> Erros de validação não apagam o que você digitou.</span></p>
          <SubmitButton label="Criar reserva" className="btn-brass" />
        </div>
      </form>
      {modalAberto && <QuickClienteModal onClose={() => setModalAberto(false)} onCreated={handleClienteCriado} />}
    </>
  );
}
