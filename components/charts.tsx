"use client";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, Legend,
} from "recharts";

const PIE_COLORS = ["#1F4639", "#D4AF37", "#0F766E", "#B8912E", "#475569", "#94a3b8"];

export function ReceitaDiariaChart({ data }: { data: { dia: string; total: number }[] }) {
  if (!data.length) return <p className="py-8 text-center text-sm text-pine-600/60">Sem dados no período.</p>;
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="receitaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2A5A4A" />
              <stop offset="100%" stopColor="#16342B" />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#E9EDEA" vertical={false} />
          <XAxis dataKey="dia" tick={{ fontSize: 11, fill: "#5B6B62" }} tickLine={false} axisLine={false} />
          <YAxis tick={{ fontSize: 11, fill: "#5B6B62" }} tickLine={false} axisLine={false} width={44} />
          <Tooltip
            cursor={{ fill: "rgba(212,175,55,.12)" }}
            contentStyle={{ borderRadius: 12, border: "1px solid #E4E9E6", fontSize: 12, boxShadow: "0 4px 16px rgba(17,24,20,.08)" }}
            formatter={(v: unknown): [string, string] => [Number(Array.isArray(v) ? v[0] : v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }), "Receita"]}
          />
          <Bar dataKey="total" fill="url(#receitaGrad)" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function FormaPagamentoChart({ data }: { data: { nome: string; total: number }[] }) {
  const filtered = data.filter((d) => d.total > 0);
  if (!filtered.length) return <p className="py-8 text-center text-sm text-pine-600/60">Sem pagamentos no período.</p>;
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={filtered} dataKey="total" nameKey="nome" innerRadius={48} outerRadius={76} paddingAngle={3}>
            {filtered.map((entry, i) => (
              <Cell key={entry.nome} fill={PIE_COLORS[i % PIE_COLORS.length]} />
            ))}
          </Pie>
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
          <Tooltip
            contentStyle={{ borderRadius: 12, border: "1px solid #E4E9E6", fontSize: 12, boxShadow: "0 4px 16px rgba(17,24,20,.08)" }}
            formatter={(v: unknown): [string, string] => [Number(Array.isArray(v) ? v[0] : v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }), "Recebido"]}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
