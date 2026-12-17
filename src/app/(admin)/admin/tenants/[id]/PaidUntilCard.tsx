"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import { addMonth, formatDay, PAYMENT_COLORS, describePayment, type PaymentStatus } from "@/lib/plans/paid-until";

interface Props {
  tenantId: string;
  day: string;
  status: PaymentStatus;
}

export function PaidUntilCard({ tenantId, day, status }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [value, setValue] = useState(day);

  async function patch(body: object, success: string) {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/tenants/${tenantId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        toast.success(success);
        router.refresh();
      } else {
        const data = await res.json().catch(() => null);
        toast.error(data?.error ?? "Não foi possível salvar");
      }
    } finally {
      setLoading(false);
    }
  }

  function register() {
    const next = addMonth(day);
    if (!window.confirm(`Registrar um pagamento? A loja ficará paga até ${formatDay(next)}.`)) return;
    patch({ registerPayment: { expected: day } }, `Pago até ${formatDay(next)}`);
  }

  return (
    <div className="bg-white p-8 rounded-[2rem] shadow-2xl shadow-slate-200/40 border border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-6">
      <div>
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Pago até</p>
        <p className="text-3xl font-black text-slate-900">{formatDay(day)}</p>
        <p data-testid="payment-status" className={`text-sm font-bold mt-1 ${PAYMENT_COLORS[status.kind]}`}>{describePayment(status)}</p>
      </div>
      <div className="flex flex-col gap-3 md:items-end">
        <button
          onClick={register}
          disabled={loading}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50"
        >
          Registrar pagamento (+1 mês)
        </button>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (value) patch({ paidUntil: value }, `Pago até ${formatDay(value)}`);
          }}
        >
          <input
            type="date"
            required
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-label="Pago até"
            className="px-3 py-1.5 text-sm border border-slate-200 rounded-md bg-white text-slate-900"
          />
          <button disabled={loading || value === day} className="text-sm font-semibold border rounded-md px-3 py-1.5 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50">
            Salvar data
          </button>
        </form>
      </div>
    </div>
  );
}
