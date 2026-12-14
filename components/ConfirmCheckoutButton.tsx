"use client";
import type React from "react";

/**
 * Botão de submit com confirmação quando há saldo pendente no checkout.
 * Renderiza (junto ao botão) um input oculto `confirm_pendencia=1` SOMENTE nesse caso.
 * Se o usuário cancelar, a submissão do formulário é bloqueada.
 */
export default function ConfirmCheckoutButton({
  saldo,
  className,
  title,
  children,
}: {
  saldo: number;
  className?: string;
  title?: string;
  children: React.ReactNode;
}) {
  const hasPendencia = saldo > 0.009;

  function onClick(e: React.MouseEvent<HTMLButtonElement>) {
    if (!hasPendencia) return;
    const msg = `Saldo pendente de ${saldo.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} (diárias + consumo). Confirmar o check-out mesmo assim?`;
    if (!window.confirm(msg)) {
      e.preventDefault();
    }
  }

  return (
    <>
      {hasPendencia && <input type="hidden" name="confirm_pendencia" value="1" />}
      <button type="submit" title={title} aria-label={title} onClick={onClick} className={className}>
        {children}
      </button>
    </>
  );
}
