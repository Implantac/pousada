"use client";
import { useState } from "react";
import { Link2, Check } from "lucide-react";
export default function CopyLink({ url, label }: { url: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1.5 rounded-lg border border-pine-200 bg-pine-50 px-2 py-1 text-[10px] font-semibold text-pine-800 hover:bg-pine-100"
      onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
      aria-label="Copiar link"
    >
      {copied ? <Check size={12} className="text-emerald-600" /> : <Link2 size={12} />} {copied ? "Copiado!" : (label ?? "Copiar link NPS")}
    </button>
  );
}
