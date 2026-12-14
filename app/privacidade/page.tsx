import Link from "next/link";

export const metadata = {
  robots: { index: true, follow: false },
  title: "Privacidade e LGPD — Pousada do Sossego",
  description: "Como a Pousada do Sossego coleta, usa e protege os dados pessoais de hóspedes (Lei Geral de Proteção de Dados).",
};

export default function PrivacidadePage() {
  const atualizado = "8 de dezembro de 2026";
  return (
    <main className="mx-auto max-w-3xl px-6 py-12 text-pine-900">
      <p className="text-[10px] font-semibold uppercase tracking-[.18em] text-brass-600">Pousada do Sossego</p>
      <h1 className="font-display mt-1 text-3xl font-semibold text-pine-950">Política de Privacidade (LGPD)</h1>
      <p className="mt-1 text-xs text-pine-600/70">Última atualização: {atualizado} · Lei nº 13.709/2018</p>

      <section className="mt-8 space-y-5 text-sm leading-relaxed">
        <div>
          <h2 className="font-semibold text-pine-950">1. Quem controla seus dados</h2>
          <p>A Pousada do Sossego é a controladora dos dados pessoais coletados neste sistema e nos canais de reserva (recepção, telefone, WhatsApp e pré-check-in on-line). Dúvidas e solicitações podem ser feitas na recepção ou pelos canais oficiais de atendimento da pousada.</p>
        </div>

        <div>
          <h2 className="font-semibold text-pine-950">2. Quais dados coletamos e por quê</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Identificação e contato</strong> (nome, CPF, telefone/WhatsApp, e-mail) — necessária para efetivar a reserva, o check-in e a emissão de recibo, nos termos do art. 7º, V, da LGPD (execução de contrato) e obrigações legais fiscais.</li>
            <li><strong>Endereço e dados de estadia</strong> (endereço, datas, acomodação, preferências informadas) — organizar a hospedagem e personalizar o atendimento (execução de contrato).</li>
            <li><strong>Dados de consumo</strong> (frigobar, serviços) — registro e cobrança correta da conta (execução de contrato).</li>
            <li><strong>Dados de acesso</strong> (logs técnicos do sistema, quando aplicável) — segurança, auditoria e prevenção a fraudes (legítimo interesse, art. 7º, IX).</li>
          </ul>
          <p className="mt-1">Não coletamos dados sensíveis (saúde, biometria, religião etc.). Preferências de alergia informadas voluntariamente no pré-check-in são usadas exclusivamente para segurança da sua estadia.</p>
        </div>

        <div>
          <h2 className="font-semibold text-pine-950">3. Compartilhamento</h2>
          <p>Usamos operadores de tecnologia que processam dados em nosso nome, sob contrato e com confidencialidade: <strong>Supabase</strong> (banco de dados e autenticação) e <strong>Vercel</strong> (hospedagem). Não vendemos dados pessoais. Compartilhamentos com autoridades públicas ocorrem apenas mediante requisição legal válida.</p>
        </div>

        <div>
          <h2 className="font-semibold text-pine-950">4. Retenção</h2>
          <p>Dados de reservas e recibos são mantidos enquanto a relação comercial durar e, encerrada esta, pelo prazo exigido pela legislação fiscal e civil (em regra, 5 anos). Depois disso, os dados são eliminados ou anonimizados.</p>
        </div>

        <div>
          <h2 className="font-semibold text-pine-950">5. Seus direitos (art. 18 da LGPD)</h2>
          <p>Você pode, a qualquer momento, solicitar: confirmação e acesso aos dados; correção de dados incompletos ou desatualizados; anonimização, bloqueio ou eliminação de dados desnecessários ou tratados em desconformidade; portabilidade e informação sobre compartilhamentos. Para exercer, fale com a recepção ou pelos canais oficiais — atenderemos no prazo legal.</p>
        </div>

        <div>
          <h2 className="font-semibold text-pine-950">6. Segurança</h2>
          <p>O sistema usa conexão criptografada (HTTPS), controle de acesso por login individual, banco com isolamento por papéis (RLS) e trilha de auditoria de ações administrativas. Nenhum sistema é 100% imune — incidentes relevantes serão comunicados conforme a LGPD e as orientações da ANPD.</p>
        </div>

        <div>
          <h2 className="font-semibold text-pine-950">7. Cookies</h2>
          <p>Utilizamos apenas cookies estritamente necessários à autenticação da equipe (sessão). Não usamos cookies de publicidade nem rastreamento por terceiros.</p>
        </div>
      </section>

      <p className="mt-10"><Link href="/login" className="text-sm font-semibold text-pine-700 hover:underline">← Voltar ao sistema</Link></p>
    </main>
  );
}
