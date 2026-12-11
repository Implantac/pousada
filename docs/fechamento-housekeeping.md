# Night audit (“Fechar o dia”) + fluxo de limpeza (housekeeping)

**Status:** implementado (Round 26) — depende da migration `0009_fechamento_housekeeping.sql`.

## 1. Fechar o dia (competência check-out)

**Onde:** `/financeiro` → cartão “Fechar o dia” (somente administradores) ou, depois de fechado, link “Recibo” no histórico.

**O que grava um fechamento imutável (`public.fechamentos`, 1 por dia):**
- Check-outs do dia: quantidade, diárias, faturado, recebido, a receber (lista das reservas com acomodação e forma de pagamento);
- Consumos (frigobar/bar) do dia;
- Despesas do dia (itens e total);
- `receita_dia` (hospedagem faturada + consumos) e `resultado_dia` (receita − despesas);
- `limpeza_pendente` no momento do fechamento;
- Quem fechou e quando (`fechado_por`, `fechado_em`).

**Imutabilidade:** a tabela tem RLS com `select/insert` para autenticados e **nenhuma policy de `update`/`delete`** — a app nunca edita um fechamento. Para corrigir um erro do dia, lance a diferença no próximo fechamento ou fale com o Supabase (SQL Editor) — a trilha de auditoria (`logs`, `acao=fechamento`) registra tudo.

**Reenvio:** cada fechamento na lista tem botões **WhatsApp** (abre conversa com o número cadastrado em Estabelecimento com mensagem pronta) e **Recibo** (`/fechamento/[id]`, imprimível, sem PII além das reservas do dia).

**Competência:** usa `checkout` como régua (igual ao DRE do mês). Fechamento de um dia sem movimento gera snapshot zerado — isso é desejado (comprova que o dia foi conferido).

## 2. Check-out → limpeza automática

No **check-out de qualquer reserva** (seja pela tela de Reservas, por “Encerrar hospedagem” no pagamento ou por botão próprio), a acomodação passa para `situacao='limpeza'` e a auditoria registra. Acomodações já em `limpeza`/`manutencao` não são sobrescritas. Reserva nova na mesma acomodação é bloqueada enquanto estiver em limpeza — mesma regra de sempre (`criacao bloqueada em limpeza`).

## 3. Painel da camareira (`/limpeza`)

- Link público, pensado para celular, **sem dados de hóspedes** — só nome/número da acomodação.
- Camareira digita o **PIN** (4–8 dígitos, definido pelo admin em `/configuracoes` → “PIN da camareira”) e toca em **Quarto pronto**; a acomodação volta para `disponivel` na hora e a ação fica registrada em `logs` como `Disponível (PIN da recepção — visão de camareira)`.
- PIN incorreto não libera nada; sem PIN configurado, a página fica bloqueada com instrução. Remova o PIN a qualquer momento no mesmo lugar (deixar vazio).

## 4. Operação diária sugerida

1. 18h: recepção confere `/financeiro` → “Fechar o dia” de hoje.
2. Confere pendências (a receber) e envia o recibo ao dono pelo WhatsApp (1 toque).
3. Camareira abre `/limpeza` no celular e libera os quartos limpos.
4. Se algum quarto ficar bloqueado por limpeza no fim do dia, o próprio fechamento mostra `limpeza_pendente`.

## 5. Limites conhecidos

- O fechamento **não trava** edição retroativa no financeiro (competência de qualquer dia pode ser recalculada pelas telas comuns). A trava é o documento: uma vez fechado, aquele dia tem um recibo imutável de referência.
- PIN compartilhado não substitui conta individual; é um mecanismo de operação para equipe pequena.
- Não há e-mail automático — a confirmação ao dono é via WhatsApp (toque único), como no restante do sistema.
