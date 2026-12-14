"use client";
// Carregamento sob demanda (next/dynamic) dos gráficos recharts (~110 KB de JS) —
// só baixa quando a página que usa o gráfico renderiza de verdade.
import dynamic from "next/dynamic";

const ReceitaDiariaChart = dynamic(() => import("./charts").then((m) => m.ReceitaDiariaChart), {
  ssr: false,
  loading: () => <div className="h-56 w-full animate-pulse rounded-xl bg-pine-100/60" aria-hidden />,
});
const FormaPagamentoChart = dynamic(() => import("./charts").then((m) => m.FormaPagamentoChart), {
  ssr: false,
  loading: () => <div className="h-56 w-full animate-pulse rounded-xl bg-pine-100/60" aria-hidden />,
});

export { ReceitaDiariaChart, FormaPagamentoChart };
