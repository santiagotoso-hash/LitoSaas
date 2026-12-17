"use client";

import { paymentMethodLabel } from "@/lib/payment-methods";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

const COLORS: Record<string, string> = {
  DINHEIRO: "#22c55e",
  PIX: "#14b8a6",
  CREDITO: "#6366f1",
  DEBITO: "#f59e0b",
};

interface PaymentPieChartProps {
  data: { paymentMethod: string | null; count: number; revenue: number }[];
  onPieClick: () => void;
}

export default function PaymentPieChart({ data, onPieClick }: PaymentPieChartProps) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <PieChart>
        <Pie 
          data={data.map((d) => ({ ...d, label: paymentMethodLabel(d.paymentMethod) }))}
          dataKey="count" 
          nameKey="label" 
          cx="50%" 
          cy="50%" 
          outerRadius={80} 
          label={({ name, percent }: { name?: string; percent?: number }) =>
            `${name ?? ""} ${((percent ?? 0) * 100).toFixed(0)}%`
          }
          labelLine={false}
          fontSize={10}
          onClick={onPieClick}
          style={{ cursor: "pointer" }}
        >
          {data.map((entry) => (
            <Cell key={entry.paymentMethod ?? "none"} fill={COLORS[entry.paymentMethod ?? ""] ?? "#94a3b8"} />
          ))}
        </Pie>
        <Tooltip
          formatter={(v) => [String(v ?? ""), "Pedidos"] as [string, string]}
          contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: 12 }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}
