/**
 * Monta link wa.me com mensagem pré-preenchida (WhatsApp abre com o texto pronto).
 * Assume número brasileiro quando não há DDI (prefixo 55).
 * Retorna null se o telefone for inválido.
 */
export function whatsappLink(telefone: string | null | undefined, mensagem: string): string | null {
  if (!telefone) return null;
  let d = String(telefone).replace(/\D/g, "");
  if (!d) return null;
  if (d.startsWith("0")) d = d.slice(1);
  if (!d.startsWith("55")) d = "55" + d;
  if (d.length < 12) return null;
  return `https://wa.me/${d}?text=${encodeURIComponent(mensagem)}`;
}

export const msgConfirmacaoReserva = (p: { nome: string; id: number; checkin: string; checkout: string; diarias: number; acomodacao?: string | null; total: string; preCheckinUrl?: string | null }) =>
  `Olá, ${p.nome}! Aqui é da *Pousada do Sossego* confirmando sua reserva nº ${p.id}:\n` +
  `📅 Check-in ${p.checkin} · Check-out ${p.checkout} (${p.diarias} ${p.diarias === 1 ? "diária" : "diárias"})\n` +
  `🛏 ${p.acomodacao ?? "Acomodação a confirmar"} · 💵 ${p.total}` +
  (p.preCheckinUrl ? `\n\n✅ *Pré-check-in rápido* (leva 1 minuto e evita fila na recepção):\n${p.preCheckinUrl}` : ``) +
  `\n\nQualquer dúvida estou à disposição. Será um prazer receber você!`;

export const msgLembreteCheckout = (p: { nome: string; checkout: string }) =>
  `Olá, ${p.nome}! Esperamos que esteja aproveitando bastante a *Pousada do Sossego*.\n` +
  `Seu check-out está previsto para *${p.checkout}*. Se precisar ajustar o horário, é só nos avisar. Até logo!`;

export const msgAgradecimento = (p: { nome: string }) =>
  `Olá, ${p.nome}! Muito obrigado pela sua estadia na *Pousada do Sossego*. Foi uma alegria receber você!\n` +
  `Se puder dedicar um minutinho, sua avaliação no Google ajuda muito a gente: basta buscar "Pousada do Sossego".\n` +
  `Esperamos você de volta em breve!`;

export const msgCobrancaSaldo = (p: { nome: string; id: number; saldo: string; contexto: "checkin" | "check-out" | "reserva" }) =>
  `Olá, ${p.nome}! Aqui é da *Pousada do Sossego*. Tudo bem?\n` +
  (p.contexto === "check-out"
    ? `Consta em aberto o saldo de *${p.saldo}* da sua estadia (reserva nº ${p.id}).`
    : `Consta em aberto o saldo de *${p.saldo}* da reserva nº ${p.id}.`) +
  `\nPode nos enviar um Pix ou nos avisar como prefere pagar. Obrigado pela confiança!`;
