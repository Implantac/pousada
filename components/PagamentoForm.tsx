"use client";
import { useFormState } from "react-dom";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { registrarPagamentoAction } from "@/app/(app)/actions";
import { Field } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { CheckCircle2, AlertCircle, Wallet } from "lucide-react";

type ActionState = { ok?: string; erro?: string };

/** Formulário de recebimento que preserva o valor digitado se der erro. */
export default function PagamentoForm({
  id,
  saldoDefault,
  quitada,
  status,
  formaAtual,
  formas,
}: {
  id: number;
  saldoDefault: string;
  quitada: boolean;
  status: string;
  formaAtual: number | null;
  formas: { id: number; nome: string }[];
}) {
  const router = useRouter();
  const [state, formAction] = useFormState<ActionState, FormData>(registrarPagamentoAction as any, {});

  // sucesso → recarrega os dados do servidor (resumo/saldo atualizam sozinhos)
  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state?.ok, router]);

  return (
    <>
      {state?.erro && (
        <div role="alert" className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-800">
          <AlertCircle size={18} /> {state.erro}
        </div>
      )}
      {state?.ok && (
        <div role="status" className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          <CheckCircle2 size={18} /> {state.ok}
        </div>
      )}
      <h2 className="flex items-center gap-2 font-display text-base font-semibold text-pine-950"><Wallet size={17} className="text-brass-500" /> Registrar recebimento</h2>
      <form action={formAction} className="mt-4 grid gap-4 sm:grid-cols-2">
        <input type="hidden" name="id" value={id} />
        <Field label="Valor recebido (R$) *">
          <input name="valor" required inputMode="decimal" defaultValue={quitada ? "" : saldoDefault} placeholder="0,00" className="input text-lg font-semibold" />
        </Field>
        <Field label="Forma de pagamento">
          <select name="forma_pagamento_id" className="input" defaultValue={formaAtual ?? ""}>
            <option value="">A definir / não alterar</option>
            {formas.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
          </select>
        </Field>
        <div className="sm:col-span-2">
          <div className="rounded-xl border border-pine-100 bg-cream px-4 py-3 text-xs text-pine-700">
            <p><strong>Dica:</strong> o valor vem preenchido com o saldo total. Para pagamento parcial, digite apenas o que entrou — o restante fica registrado como saldo.</p>
            {status === "checkin" && (
              <label className="mt-2 flex cursor-pointer select-none items-center gap-2">
                <input type="checkbox" name="checkout_junto" value="1" className="h-4 w-4 rounded border-pine-300" />
                <span><strong>Fazer check-out junto</strong> — liberar a acomodação após registrar este pagamento</span>
              </label>
            )}
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-pine-100 pt-4 sm:col-span-2">
          <p className="text-[10px] text-pine-600/70">Registro auditado em <strong>Auditoria</strong> com data, hora e usuário.</p>
          <SubmitButton label="Registrar pagamento" className="btn-brass" />
        </div>
      </form>
      {quitada && (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-700"><CheckCircle2 size={12} /> Esta reserva está quitada. Registrar outro valor só se houver diferença a cobrir.</p>
      )}
    </>
  );
}
