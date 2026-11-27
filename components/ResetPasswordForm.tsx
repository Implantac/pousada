"use client";
import React from "react";
import { resetFuncionarioPassword } from "@/app/(app)/actions";
import { KeyRound } from "lucide-react";

/** Mini-formulário por funcionário para redefinição de senha (admin). */
export default function ResetPasswordForm({ id, nome }: { id: string; nome: string }) {
  return (
    <form action={resetFuncionarioPassword} className="flex items-center gap-1.5">
      <input type="hidden" name="id" value={id} />
      <input
        type="password"
        name="password"
        required
        minLength={8}
        autoComplete="new-password"
        placeholder="nova senha (mín. 8)"
        className="input !h-8 !w-36 !text-xs"
      />
      <button
        type="submit"
        title={`Redefinir a senha de ${nome}`}
        aria-label={`Redefinir a senha de ${nome}`}
        className="rounded-lg border border-sky-200 p-1.5 text-sky-700 transition hover:bg-sky-50"
        onClick={(e) => {
          if (!window.confirm(`Redefinir a senha de ${nome}? A senha atual dele(a) deixa de funcionar.`)) e.preventDefault();
        }}
      >
        <KeyRound size={14} />
      </button>
    </form>
  );
}
