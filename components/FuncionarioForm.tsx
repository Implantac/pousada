"use client";
import { useActionState } from "react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { salvarFuncionarioAction } from "@/app/(app)/actions";
import { Field } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { CheckCircle2, AlertCircle } from "lucide-react";

type ActionState = { ok?: string; erro?: string };

/** Criação de funcionário sem perda do que foi digitado em caso de erro. */
export default function FuncionarioForm() {
  const router = useRouter();
  const [formKey, setFormKey] = useState(0);
  const [state, formAction] = useActionState<ActionState, FormData>(salvarFuncionarioAction as any, {});

  useEffect(() => {
    if (state?.ok) {
      setFormKey((k) => k + 1);
      router.refresh();
    }
  }, [state?.ok, router]);

  return (
    <>
      {state?.erro && (
        <div role="alert" className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-800">
          <AlertCircle size={18} /> {state.erro}
        </div>
      )}
      {state?.ok && (
        <div role="status" className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          <CheckCircle2 size={18} /> {state.ok} <span className="text-xs font-normal">— o funcionário já pode entrar com o e-mail e a senha definida.</span>
        </div>
      )}
      <form key={formKey} action={formAction} className="mt-4 space-y-3">
        <Field label="Nome *"><input name="nome" required className="input" placeholder="Maria Silva" /></Field>
        <Field label="E-mail de acesso *"><input type="email" name="email" required className="input" placeholder="maria@pousadasossego.com.br" /></Field>
        <Field label="Senha inicial * (mín. 8)"><input type="password" name="password" required minLength={8} className="input" placeholder="••••••••" autoComplete="new-password" /></Field>
        <Field label="Nível de acesso">
          <select name="nivel" className="input" defaultValue="2">
            <option value="2">Operador — acesso operacional</option>
            <option value="1">Administrador — acesso total</option>
          </select>
        </Field>
        <SubmitButton label="Cadastrar funcionário" className="btn-brass" />
      </form>
    </>
  );
}
