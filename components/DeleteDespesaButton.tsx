"use client";
import React from "react";
import { deleteDespesa } from "@/app/(app)/actions";
import { Trash2 } from "lucide-react";

export default function DeleteDespesaButton({ id, descricao }: { id: number; descricao: string }) {
  return (
    <form action={deleteDespesa}>
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        title={`Excluir despesa: ${descricao}`}
        aria-label={`Excluir despesa: ${descricao}`}
        onClick={(e) => {
          if (!window.confirm(`Excluir a despesa "${descricao}"?`)) e.preventDefault();
        }}
        className="rounded-lg p-1.5 text-red-500 transition hover:bg-red-50 hover:text-red-700"
      >
        <Trash2 size={15} />
      </button>
    </form>
  );
}
