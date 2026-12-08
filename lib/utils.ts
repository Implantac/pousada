export const fmtMoeda = (v: number | null | undefined) =>
  (v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const fmtData = (d: string | null | undefined) => {
  if (!d) return "—";
  const match = String(d).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return d;
  const [, y, m, day] = match;
  return `${day}/${m}/${y}`;
};

export const fmtDataHora = (d: string | null | undefined) => {
  if (!d) return "—";
  return new Date(d).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
};

export const hojeISO = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

export const diffDias = (a: string, b: string) =>
  Math.round((new Date(b + "T00:00:00").getTime() - new Date(a + "T00:00:00").getTime()) / 86400000);

/** Aceita "1.234,56", "380,00", "380.00", "1.234" e devolve número (vírgula = decimal; ponto único com 3 dígitos = milhar; senão decimal). */
export const parseMoeda = (v: FormDataEntryValue | null): number => {
  if (!v) return 0;
  let s = String(v).trim();
  if (s.includes(",")) {
    s = s.replace(/\./g, "").replace(",", ".");
  } else if ((s.match(/\./g) || []).length > 1) {
    s = s.replace(/\./g, ""); // múltiplos pontos sem vírgula: separadores de milhar
  } else {
    const m = s.match(/^(\d+)\.(\d+)$/);
    if (m && m[2].length === 3) s = s.replace(".", ""); // "1.234" → 1234 (milhar pt-BR)
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
};

export const parseNum = (v: FormDataEntryValue | null): number => {
  const n = Number(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

export const clampInt = (v: FormDataEntryValue | null, def: number) => {
  const n = parseInt(String(v ?? ""), 10);
  return Number.isFinite(n) && n > 0 ? n : def;
};
