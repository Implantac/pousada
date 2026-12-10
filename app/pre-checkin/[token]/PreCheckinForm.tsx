"use client";
import { useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";

export default function PreCheckinForm({
  token,
  inicial,
}: {
  token: string;
  inicial: {
    cpf?: string | null; telefone?: string | null; celular?: string | null; email?: string | null;
    cep?: string | null; endereco?: string | null; numero?: string | null; bairro?: string | null; cidade?: string | null; uf?: string | null;
  };
}) {
  const [form, setForm] = useState({
    cpf: inicial.cpf ?? "",
    telefone: inicial.telefone ?? "",
    celular: inicial.celular ?? "",
    email: inicial.email ?? "",
    cep: inicial.cep ?? "",
    endereco: inicial.endereco ?? "",
    numero: inicial.numero ?? "",
    bairro: inicial.bairro ?? "",
    cidade: inicial.cidade ?? "",
    uf: inicial.uf ?? "",
    chegada: "",
    hospedes: "",
    comentarios: "",
    empresa: "", // honeypot: humanos não veem este campo
  });
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErro(null);
    try {
      const res = await fetch("/api/pre-checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, ...form }),
      });
      const data = await res.json();
      if (res.ok && data.ok) setDone(data.message);
      else setErro(data.message || "Não foi possível enviar. Tente novamente.");
    } catch {
      setErro("Falha de conexão. Verifique sua internet e tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  if (done) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center">
        <CheckCircle2 size={40} className="text-emerald-600" />
        <p className="font-display text-lg font-semibold text-emerald-900">{done}</p>
        <p className="text-sm text-emerald-800/80">A recepção já tem seus dados — o check-in no dia será rapidinho. Boa viagem!</p>
      </div>
    );
  }

  const field = (label: string, name: keyof typeof form, props: React.InputHTMLAttributes<HTMLInputElement> = {}, col?: string) => (
    <label className={col ?? ""}>
      <span className="label">{label}</span>
      <input className="input" name={name} value={form[name]} onChange={set(name)} {...props} />
    </label>
  );

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-1 font-display text-base font-semibold text-pine-950">Seus dados</legend>
        {field("CPF", "cpf", { placeholder: "000.000.000-00", inputMode: "numeric" })}
        {field("E-mail", "email", { type: "email", placeholder: "voce@email.com" })}
        {field("Telefone / fixo", "telefone", { placeholder: "(43) 3000-0000", inputMode: "tel" })}
        {field("Celular / WhatsApp", "celular", { placeholder: "(43) 90000-0000", inputMode: "tel" })}
      </fieldset>

      <fieldset className="grid gap-3 sm:grid-cols-6">
        <legend className="mb-1 font-display text-base font-semibold text-pine-950">Endereço</legend>
        <div className="sm:col-span-1">{field("CEP", "cep", { placeholder: "86813-000" })}</div>
        <div className="sm:col-span-4">{field("Endereço", "endereco", { placeholder: "Rua, avenida…" })}</div>
        <div className="sm:col-span-1">{field("Nº", "numero", { placeholder: "123" })}</div>
        <div className="sm:col-span-2">{field("Bairro", "bairro", { placeholder: "Centro" })}</div>
        <div className="sm:col-span-3">{field("Cidade", "cidade", { placeholder: "Apucarana" })}</div>
        <div className="sm:col-span-1">{field("UF", "uf", { maxLength: 2, placeholder: "PR" })}</div>
      </fieldset>

      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-1 font-display text-base font-semibold text-pine-950">Sua chegada</legend>
        {field("Horário previsto de chegada", "chegada", { placeholder: "ex.: 14h30" })}
        {field("Hóspedes", "hospedes", { placeholder: "ex.: 2 adultos + 1 criança (8 anos)" })}
      </fieldset>

      {/* Honeypot anti-bot: invisível para humanos, preenchido por robôs */}
      <input
        type="text"
        name="empresa"
        value={form.empresa}
        onChange={set("empresa")}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="pointer-events-none absolute left-[-9999px] h-0 w-0 opacity-0"
      />

      <label className="block">
        <span className="label">Algo que devemos saber?</span>
        <textarea className="input min-h-[88px]" name="comentarios" value={form.comentarios} onChange={set("comentarios")} placeholder="Alergias, preferência de quarto, precisar de estacionamento, viagem com pet…" />
      </label>

      {erro && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{erro}</p>}

      <button type="submit" disabled={saving} className="btn-brass w-full !py-3 text-base disabled:opacity-60">
        {saving ? <><Loader2 size={18} className="animate-spin" /> Enviando…</> : <><Send size={18} /> Enviar pré-check-in</>}
      </button>
      <p className="text-center text-[10px] text-pine-600/60">Seus dados são usados apenas pela Pousada do Sossego para o seu check-in.</p>
    </form>
  );
}
