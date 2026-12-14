// Estornos de cancelamento aparecem como lançamentos em `logs` (acao = "estorno"),
// com descrição no formato: `Reserva #N: estorno de R$ 1.234,56 registrado no cancelamento ...`.
// Não há coluna estruturada no banco (de propósito: manter simples), então o parse é
// feito aqui e coberto por testes.

const RE = /estorno de R\$\s*([\d.]+,\d{2})/i;

/** Extrai o valor (em reais) de uma descrição de log de estorno. */
export function parseEstornoValor(descricao: string | null | undefined): number | null {
  const m = String(descricao ?? "").match(RE);
  if (!m) return null;
  const n = Number(m[1].replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export interface EstornosResumo {
  total: number;
  count: number;
}

/** Soma valores de uma lista de logs de estorno. */
export function sumEstornos(logs: Array<{ descricao?: string | null }>): EstornosResumo {
  let total = 0;
  let count = 0;
  for (const l of logs || []) {
    const v = parseEstornoValor(l?.descricao);
    if (v !== null) {
      total += v;
      count += 1;
    }
  }
  return { total: Number(total.toFixed(2)), count };
}
