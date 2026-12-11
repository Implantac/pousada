# Importador do legado PHP → sistema novo

Para sair do legado com **clientes e histórico de reservas** sem redigitar nada. Feito para hoje: exportar CSV do PHP/phpMyAdmin/Excel, revisar num dry-run e gravar.

## 1. Preparar os CSVs

Coloque os arquivos numa pasta (ex.: `~/importacao/`). Pode ter um, dois ou os três:

| Arquivo | Obrigatório? | Conteúdo |
|---|---|---|
| `acomodacoes.csv` | não | Suítes/quartos e diária |
| `clientes.csv` | não | Hóspedes (cadastro completo) |
| `reservas.csv` | não | Reservas/estadias históricas |

**Como exportar do legado**
- **phpMyAdmin**: abra a tabela → aba **Exportar** → método Rápido → formato **CSV**. Se oferecer "latin1", mantenha — o script detecta e converte.
- **Excel**: Arquivo → Salvar como → **CSV UTF-8 (delimitado por ponto e vírgula) (*.csv)**.
- **Acesso direto ao mySQL**: `mysql -u usuario -p -e "SELECT ... FROM tbl" --batch > clientes.csv` (campos separados por tab não — use `INTO OUTFILE` ou Excel como ponte).

**Regras do formato**
- Delimitador `;` **ou** `,` — detectado pela 1ª linha.
- Datas: `dd/mm/aaaa` ou `aaaa-mm-dd`. Valores: `1.234,56`, `1234.56` ou `R$ 1.234,56`. CPF pode vir com pontuação (só os dígitos são usados para deduplicar).
- **Nomes das colunas são tolerantes**: sem acento/maiúsculas, aceita apelidos (ex.: `hospede`, `consumidor`, `fone`, `whatsapp`, `situacao`). Na dúvida, rode o dry-run — o log mostra o que entendeu de cada linha.
- Modelos prontos em `scripts/import-legacy/templates/` (use como referência de cabeçalho).

**Mapeamento de status da reserva**: `finalizada/concluída/encerrada` → `checkout` · `hospedado/em andamento` → `checkin` · `cancelada` → `cancelada` · qualquer outra coisa → `reservada`.

## 2. Rodar (sempre dry-run primeiro)

Na raiz do repositório:

```bash
node scripts/import-legacy/importar.mjs --dir ~/importacao            # DRY-RUN: nada é gravado
node scripts/import-legacy/importar.mjs --dir ~/importacao --apply    # grava de verdade
```

Flags úteis:
- `--update` — atualiza clientes/acomodações já existentes (padrão: **pular**; nunca sobrescreve sem pedir)
- `--create-formas` — cria forma de pagamento desconhecida em vez de só avisar
- `--env /caminho/.env.local` — aponta outro arquivo de variáveis (padrão `.env.local`)
- `--no-log` — não registrar a importação em `/logs`

O que o script garante:
- ✅ **Nada é apagado** em nenhuma circunstância.
- ✅ **Idempotente**: clientes deduplicados por CPF → e-mail → nome; acomodações por nome; reservas por (acomodação, check-in, check-out, valor total). Rodar duas vezes não duplica.
- ✅ **Reservas só entram depois das acomodações** (crie/ importe as acomodações primeiro — o script executa nessa ordem).
- ✅ Homem no circuito: dry-run mostra tudo o que seria criado; erros por linha com número exato.
- ✅ Ao final com `--apply`, registra uma linha em `/logs` (`importacao_legado`) com o resumo.

## 3. Conferir depois da importação

1. `/clientes` — confira alguns nomes e CPFs.
2. `/acomodacoes` — confira as diárias.
3. `/reservas` — o histórico importado aparece normalmente (status `checkout` nas antigas).
4. `/relatorios` — ocupação e receita histórica passam a considerar os dados importados.

## 4. Se algo saiu errado

O script não apaga nada. Para desfazer:
- **Antes de gravar (dry-run)**: só corrija o CSV e rode de novo.
- **Depois de gravar**: identifique o que foi criado (filtrando por `created_at` recente em `/logs` ou no SQL Editor) e corrija pontualmente. Em último caso, como há backup CSV em `/home/user/backups/2026-12-08/` e o banco é pequeno hoje, um restore coordenado é possível — fale com o suporte antes.

## 5. Ordem recomendada para o primeiro uso real

1. Confira `/acomodacoes` (cadastre as suítes reais se ainda não estiverem).
2. Exporte e importe `clientes.csv` (dry-run → apply).
3. Exporte e importe `reservas.csv` (dry-run → apply).
4. Lance as reservas futuras confirmadas manualmente pelo sistema (o importador é para **histórico**; reservas novas merecem o fluxo normal com pré-check-in e WhatsApp).
5. Cadastre formas de pagamento faltantes em `/configuracoes` ou use `--create-formas`.
