# Reserva direta pelo site + integração iCal (canais)

**Status:** implementado (Round 25). `/reservar` público no ar após deploy; Pix opcional (ver item 3 abaixo).

## 1. Como funciona a reserva pública

1. Visitante abre `https://<domínio>/reservar` (público, sem login).
2. Escolhe datas → vê **apenas acomodações livres** no período (mesmas regras do sistema: `status != cancelada`, `checkin`/`checkout` sobrepostos ocupam, situação operacional ≠ `disponivel` oculta).
3. Preenche nome, CPF/celular/e-mail/observações → **Confirmar reserva**.
4. `POST /api/reservar`:
   - valida datas (sem passado, checkout > checkin, ≤ 60 diárias), honeypot anti-spam, rate limit de 8 pedidos/h por IP;
   - revalida disponibilidade no servidor (nunca confia na UI);
   - reaproveita cadastro de hóspede por CPF → celular → e-mail (últimos 9 dígitos, ignora formatação), senão cria cadastro mínimo;
   - cria reserva `status=reservada`, `canal=site`, `valor_pago=0`, com `precheckin_token` automático;
   - grava auditoria em `logs` (`acao=cadastro`).
5. Cliente cai em `/reservar/obrigado/[token]`: vê o resumo e um **botão de WhatsApp** para confirmar com a recepção (e, se `MERCADOPAGO_ACCESS_TOKEN` estiver configurado, um botão **Pagar com Pix**).

A equipe vê a reserva em `/` e `/reservas` como qualquer outra; o pré-check-in já pode ser enviado pelo link mágico de sempre.

## 2. Publicação (operação)

- O link público é `https://pousada-sossego.vercel.app/reservar`. **Compartilhe no site, no Instagram e no WhatsApp Business.**
- Honeypot + rate limit são "melhores esforços" (memória volatile, limites por instância). Não impedem abuso persistente; para exposição séria, ponha o domínio atrás de WAF (Vercel já oferece proteção básica).
- A página não expõe dado pessoal: só nome/capacidade/preço público + o resumo da própria reserva via token.

## 3. Pix (opcional; sem PSP não há cobrança automática)

Sem credenciais, a reserva é criada e o **pagamento fica combinado por WhatsApp / balcão**. Com Mercado Pago:

1. Crie uma aplicação em https://www.mercadopago.com.br/developers → pegue o **Access Token de produção**.
2. No Vercel → Project → Settings → Environment Variables (produção): `MERCADOPAGO_ACCESS_TOKEN=APP_USR-...`
3. Redeploy. A página de obrigado passa a mostrar **Pagar com Pix agora** → cria preferência de Checkout Pro (`/api/pix?token=...`) com os dados da reserva e o Mercado Pago devolve o hóspede para `/reservar/obrigado/<token>`.
4. **Confirmar pagamento** continua manual na recepção (o MP não é consultado em tempo real pelo sistema). Confira em https://www.mercadopago.com.br/activities e lance o pagamento em `Reservas → Pagamento` normalmente.
5. Taxa Mercado Pago ~ 0,99% + tarifa (Pix); o dinheiro cai na conta do MP da pousada.

> Alternativa mais simples: deixar Pix/WhatsApp sem gateway — a pousada emite chave Pix estática no balcão ou envia a cobrança pelo próprio WhatsApp após confirmar a reserva. Zero taxa de plataforma, zero código.

## 4. iCal — exportar ocupação para Booking.com / Airbnb

1. Rode a migration `supabase/migrations/0008_site_ical.sql` no SQL Editor (adiciona `estabelecimento.ical_token uuid default gen_random_uuid()`).
2. Em `/configuracoes` aparece **URL do feed** (algo como `https://pousada-sossego.vercel.app/api/ical/<uuid>`). É um segredo de leitura: não publique.
3. Cole a URL em **Booking.com → Extranet → Tarifas e disponibilidade → Sincronizar calendários → Exportar** e em **Airbnb → Anúncio → Disponibilidade → Sincronizar calendários**.
4. O feed contém só `DTSTART/DTEND` + `SUMMARY: Ocupado — reserva #id` (sem PII). Atualização a cargo do canal (Booking: minutos; Airbnb: até 2h).
5. Troque o token se vazar: `update estabelecimento set ical_token = gen_random_uuid();` no SQL Editor (e colhe a URL nova).

## 5. iCal — importar bloqueios dos canais para o mapa

Em `/configuracoes`, seção **Importar bloqueios**: baixe o .ics do canal, abra-o num editor de texto simples, cole o conteúdo, escolha a acomodação e clique em **Importar bloqueios**.

- Cada `VEVENT` vira uma reserva `status=reservada`, `canal=iCal`, **sem hóspede e com valor R$ 0** (não entra como receita; só bloqueia o período).
- Dedup por `UID` do canal (`[iCal] uid=<uid>` em `observacoes`) — pode reimportar o mesmo feed sem duplicar.
- Eventos `STATUS:CANCELLED` e passados são ignorados.
- Se o bloqueio conflita com uma reserva sua real, o sistema avisa na mensagem (nome das datas) e cria o bloqueio mesmo assim — decida você o que vale; não se perde informação.

## 6. Riscos e limites conhecidos

- OTA iCal **não é em tempo real** (até 2h). Reserva feita na Booking às 14h pode ser vendida de novo no site às 16h se alguém estiver de olho no mapa. Para 100% de consistência seria preciso Channel Manager com push de inventário (custo mensal) — com 6 unidades, o combinado "atualizo o feed + olho o mapa" resolve.
- Canal pode exportar checkout = checkin (dias de 24h); tratamos checkout como início do dia livre (padrão de OTA).
- Reservas importadas via iCal nunca devem ir para `checkin`/`checkout` automaticamente; elas só ocupam a disponibilidade.
