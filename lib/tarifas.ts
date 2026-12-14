// Tarifas sazonais / feriados (migration 0012).
// Regra de escolha por noite:
//   1) tarifa específica da acomodação vence tarifa global ("todas");
//   2) entre candidatas do mesmo nível, vence a faixa MAIS ESTREITA (de–ate menor);
//   3) empate: a mais recente (maior id).
// Noite é a data de check-in ... check-out−1. Tarifa vigente naquela data.

export type Tarifa = {
  id: number;
  acomodacao_id: number | null;
  nome: string;
  de: string; // YYYY-MM-DD
  ate: string; // YYYY-MM-DD (inclusive)
  valor_diaria: number;
  ativo: boolean;
};

const spanDays = (t: Tarifa) => Math.round((new Date(t.ate + "T00:00:00").getTime() - new Date(t.de + "T00:00:00").getTime()) / 864e5);

export function tarifaParaData(tarifas: Tarifa[], acomodacaoId: number | null, dateStr: string): Tarifa | null {
  const ativas = (tarifas || []).filter((t) => t && t.ativo !== false && dateStr >= t.de && dateStr <= t.ate);
  const específicas = ativas.filter((t) => acomodacaoId !== null && t.acomodacao_id === acomodacaoId);
  const gerais = ativas.filter((t) => t.acomodacao_id === null);
  const pick = (arr: Tarifa[]) =>
    arr.sort((a, b) => spanDays(a) - spanDays(b) || b.id - a.id)[0] ?? null;
  return pick(específicas) ?? pick(gerais);
}

export interface NoiteBreakdown {
  date: string;
  valor: number;
  tarifa: string | null; // nome da tarifa sazonal aplicada, ou null (diária base)
}

export interface EstadiaCalculada {
  total: number;
  noites: number;
  breakdown: NoiteBreakdown[];
  sazonais: number; // quantas noites foram de tarifa sazonal
}

/** Soma noite a noite: tarifa sazonal quando existir, senão a diária base. */
export function calcularEstadia(tarifas: Tarifa[], acomodacaoId: number | null, valorDiariaBase: number, checkin: string, checkout: string): EstadiaCalculada {
  const start = new Date(checkin + "T00:00:00");
  const end = new Date(checkout + "T00:00:00");
  const noites = Math.round((end.getTime() - start.getTime()) / 864e5);
  const breakdown: NoiteBreakdown[] = [];
  if (!Number.isFinite(noites) || noites <= 0) return { total: 0, noites: Math.max(0, noites || 0), breakdown, sazonais: 0 };
  let total = 0;
  let sazonais = 0;
  for (let i = 0; i < noites; i++) {
    const d = new Date(start.getTime() + i * 864e5);
    const date = d.toLocaleDateString("sv-SE");
    const t = tarifaParaData(tarifas, acomodacaoId, date);
    const valor = t ? Number(t.valor_diaria) : Number(valorDiariaBase);
    if (t) sazonais += 1;
    breakdown.push({ date, valor, tarifa: t?.nome ?? null });
    total += valor;
  }
  return { total: Number(total.toFixed(2)), noites, breakdown, sazonais };
}
