# Pós-venda — agradecimento, NPS e reativação

**Status:** implementado (Round 27) — depende da migration `0010_pos_venda.sql` (templates + respostas NPS + `google_review_url` + `vip_min_estadias`).

## 1. O funil

Check-out → **aguardar D+1** → WhatsApp com template “Agradecimento” (inclui link de avaliação NPS) → hóspede abre `/nps/<token>` → nota 0–10 e comentário →
- **0–6 (detratores):** alerta registrado em **Auditoria** (`acao=alerta`) com a nota; a tela de obrigado mostra o botão de WhatsApp direto com a recepção (nunca pede Google);
- **7–8:** agradecimento simples;
- **9–10 (promotores):** botão grande **“Avaliar no Google”** (link configurado em Configurações).

## 2. Onde editar os templates e o link do Google

**Configurações → Pós-venda** (admin): 3 templates editáveis com marcadores `{{primeiro_nome}}`, `{{nome}}`, `{{link_nps}}`, `{{ultima_estada}}`, `{{pousada}}`, mais o link de avaliação do Google (ex.: `https://g.page/r/XXXX/review`) e a regra de VIP (estadias mínimas).

## 3. Onde operar no dia a dia

**Menu → Gestão → Pós-venda** (`/pos-venda`):
- Cartões: **NPS geral** (índice = %promotores − %detratores), #promotores, #detratores, pendentes de avaliação (45d);
- **Check-outs dos últimos 45 dias**: por hóspede — VIP (≥ regra), NPS já respondido (nota), ou **copiar link NPS**; botões WhatsApp “Agradecer” e “Pedir NPS”; para promotores, atalho para o Google;
- **Reengajar quem não volta**: hóspedes cuja última estadia foi há 180+ dias (e sem reserva futura), ordenados do mais antigo para o mais recente, com 1 toque no WhatsApp (template “reativação”);
- **Comentários NPS recentes** — leia e responda pessoalmente quem devolveu algo ruim.

**Regra de ouro:** nunca mande "avalie no Google" para nota ≤ 6 — só fale com a pessoa.

## 4. VIP

Qualquer hóspede com **≥ `vip_min_estadias` check-outs concluídos** (histórico todo) ganha selo **VIP** na lista de **Clientes** e na fila de pós-venda — use isso para dar colher de chá (upgrade, cortesia no café, pedido especial).

## 5. NPS — o link público

`/nps/<precheckin_token>` — mesma segurança do pré-check-in: UUID inadivinhável por reserva, sem login, sem PII de terceiros. Uma resposta por reserva (índice único em `nps_respostas.reserva_id`); segunda visita mostra “você já avaliou”. O token já existe em todas as reservas criadas desde a migration 0003 (default `gen_random_uuid()`).

## 6. Limites conhecidos

- Envio é **manual, com 1 toque** (o sistema abre o WhatsApp com a mensagem pronta) — sem disparo automático/oficial e sem custo de API; transforme em gotejamento automático só com WhatsApp Business API e opt-in LGPD.
- NPS responde só para reservas com token (toda reserva nova tem). Importadas do legado sem token não geram link — reenviar via atendimento se necessário.
- Sem e-mail — o funil assume WhatsApp (padrão da operação).
