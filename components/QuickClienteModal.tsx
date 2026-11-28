"use client";

import { useEffect, useRef, useState } from "react";
import { useFormState } from "react-dom";
import { AlertCircle, CheckCircle2, Loader2, UserPlus, X } from "lucide-react";
import { criarClienteRapidoAction } from "@/app/(app)/actions";
import { Field } from "@/components/ui";
import { useFormStatus } from "react-dom";

type QuickCliente = { id: number; nome: string; cpf?: string | null };
type QuickClienteState = { ok?: string; erro?: string; cliente?: QuickCliente };

function QuickSubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn-primary min-w-[150px] disabled:cursor-not-allowed disabled:opacity-70">
      {pending ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />}
      {pending ? "Salvando…" : "Cadastrar e usar"}
    </button>
  );
}

/**
 * Cadastro expresso de hóspede, aberto a partir do formulário de reserva.
 * Só os campos essenciais; dados complementares podem ser completados depois em /clientes.
 */
export default function QuickClienteModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (cliente: QuickCliente) => void;
}) {
  const [state, formAction] = useFormState<QuickClienteState, FormData>(criarClienteRapidoAction as any, {});
  const [formKey, setFormKey] = useState(0);
  const nomeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nomeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (state?.cliente) {
      onCreated(state.cliente);
      setFormKey((k) => k + 1);
    }
  }, [state?.cliente, onCreated]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-pine-950/55 p-3 backdrop-blur-[2px] sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-cliente-title"
      onMouseDown={onClose}
    >
      <div
        className="max-h-[94vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line bg-white shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-pine-100 px-5 py-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[.18em] text-brass-600">Cadastro rápido</p>
            <h2 id="quick-cliente-title" className="mt-0.5 font-display text-xl font-semibold text-pine-950">
              Novo hóspede
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-pine-600/80">
              Só o essencial para criar a reserva. O restante pode ser completado depois em <strong>Clientes</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar cadastro rápido"
            className="rounded-lg p-2 text-pine-600 outline-none transition hover:bg-[#F0F4F1] hover:text-pine-900 focus-visible:ring-2 focus-visible:ring-brass-500"
          >
            <X size={18} />
          </button>
        </div>

        <form key={formKey} action={formAction} className="space-y-4 px-5 py-5">
          {state?.erro && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
              <AlertCircle size={17} className="mt-0.5 shrink-0" />
              <span>{state.erro}</span>
            </div>
          )}
          {state?.ok && (
            <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
              <CheckCircle2 size={17} className="shrink-0" /> {state.ok}
            </div>
          )}

          <Field label="Nome completo *">
            <input ref={nomeRef} name="nome" required maxLength={120} autoComplete="name" placeholder="Ex.: Maria Aparecida de Souza" className="input" />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="CPF">
              <input name="cpf" inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" maxLength={14} className="input" />
            </Field>
            <Field label="Celular / WhatsApp">
              <input name="celular" inputMode="tel" autoComplete="tel-national" placeholder="(43) 99999-0000" className="input" />
            </Field>
          </div>

          <Field label="Telefone fixo">
            <input name="telefone" inputMode="tel" autoComplete="tel" placeholder="(43) 3000-0000" className="input" />
          </Field>
          <Field label="E-mail">
            <input type="email" name="email" autoComplete="email" placeholder="hospede@exemplo.com" className="input" />
          </Field>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-pine-100 pt-4">
            <p className="max-w-[240px] text-[11px] leading-snug text-pine-600/75">
              CPF duplicado é detectado automaticamente. Nenhum dado é perdido ao fechar este modal.
            </p>
            <div className="flex items-center gap-2">
              <button type="button" onClick={onClose} className="btn-ghost !h-10 !px-4">
                Cancelar
              </button>
              <QuickSubmitButton />
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
