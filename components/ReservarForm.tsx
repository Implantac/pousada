"use client";

import { useState } from "react";
import { Loader2, Send, ShieldCheck } from "lucide-react";

export default function ReservarForm(props: { acomodacaoId: number; checkin: string; checkout: string; diarias: number; acomodacao: string; total: number }) {
  const [form, setForm] = useState({ nome: "", cpf: "", celular: "", telefone: "", email: "", observacoes: "", empresa: "" });
  const [erro, setErro] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErro(null);
    try {
      const res = await fetch("/api/reservar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, acomodacao_id: props.acomodacaoId, checkin: props.checkin, checkout: props.checkout }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        window.location.href = data.token ? `/reservar/obrigado/${data.token}` : "/reservar/obrigado";
      } else {
        setErro(data.message || "Não foi possível concluir. Tente novamente.");
        setSaving(false);
      }
    } catch {
      setErro("Falha de conexão. Verifique sua internet.");
      setSaving(false);
    }
  }

  const field = (label: string, name: keyof typeof form, p: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block">
      <span className="label !text-cream/60">{label}</span>
      <input className="input" name={name} value={form[name]} onChange={set(name)} {...p} />
    </label>
  );

  return (
    <form onSubmit={onSubmit} className="mt-4 grid gap-3">
      <input type="text" name="empresa" value={form.empresa} onChange={set("empresa")} tabIndex={-1} autoComplete="off" aria-hidden="true"
             className="pointer-events-none absolute left-[-9999px] h-0 w-0 opacity-0" />
      <div className="grid gap-3 sm:grid-cols-2">
        {field("Nome completo *", "nome", { required: true, minLength: 3, autoComplete: "name", placeholder: "Maria Silva" })}
        {field("CPF", "cpf", { inputMode: "numeric", placeholder: "000.000.000-00", autoComplete: "off" })}
        {field("WhatsApp / celular *", "celular", { required: true, inputMode: "tel", placeholder: "(43) 90000-0000", autoComplete: "tel" })}
        {field("Telefone fixo", "telefone", { inputMode: "tel", placeholder: "(43) 3000-0000" })}
        {field("E-mail", "email", { type: "email", placeholder: "voce@email.com", autoComplete: "email" })}
      </div>
      <label className="block">
        <span className="label !text-cream/60">Observações</span>
        <textarea className="input min-h-[72px]" name="observacoes" value={form.observacoes} onChange={set("observacoes")}
                  placeholder="Chegada tarde? Pet? Criança? Me conta e já deixo preparado…" maxLength={500} />
      </label>

      {erro && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-2 text-sm text-red-300">{erro}</p>}

      <button type="submit" disabled={saving} className="btn-brass !py-3 text-base disabled:opacity-60">
        {saving ? <><Loader2 size={18} className="animate-spin" /> Enviando…</> : <><Send size={18} /> Confirmar reserva ({props.diarias} {props.diarias === 1 ? "diária" : "diárias"})</>}
      </button>
      <p className="flex items-center justify-center gap-1.5 text-[10px] text-cream/50"><ShieldCheck size={11} className="text-brass-400" /> Reserva sem custo agora — pagamento só no check-in ou via Pix após a confirmação.</p>
    </form>
  );
}
