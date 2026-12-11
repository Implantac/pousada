/** Render de templates do pós-venda ({{placeholder}} → valor). Puro, sem dependências. */

export type TemplateCtx = {
  nome?: string | null;
  ultima_estada?: string | null;
  acomodacao?: string | null;
  link_nps?: string | null;
  pousada?: string | null;
};

export function renderTemplate(corpo: string, ctx: TemplateCtx): string {
  const primeiroNome = (ctx.nome ?? "").trim().split(/\s+/)[0] || "tudo bem";
  const mapa: Record<string, string> = {
    nome: (ctx.nome ?? "").trim(),
    primeiro_nome: primeiroNome,
    ultima_estada: ctx.ultima_estada ?? "",
    acomodacao: ctx.acomodacao ?? "",
    link_nps: ctx.link_nps ?? "",
    pousada: ctx.pousada ?? "Pousada do Sossego",
  };
  return String(corpo ?? "").replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (full, key: string) => mapa[key.toLowerCase()] ?? full);
}
