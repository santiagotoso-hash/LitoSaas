"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";

const PLAN_BUTTONS = [
  { value: "FREE", label: "Start" },
  { value: "STARTER", label: "Basic" },
  { value: "PRO", label: "Pro" },
];

interface Props {
  tenantId: string;
  isActive: boolean;
  /** Plano pago em vigor, ou null se a loja está em teste ou vencida. */
  activePlan: string | null;
}

export function AdminTenantActions({ tenantId, activePlan, isActive }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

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

  function activate(plan: string, label: string) {
    if (!window.confirm(`Ativar o plano ${label} para esta loja? Faça isso depois de receber o pagamento.`)) return;
    patch({ plan }, `Plano ${label} ativado`);
  }

  function toggleBlock() {
    if (isActive && !window.confirm("Bloquear esta loja? Os usuários dela perdem o acesso ao sistema.")) return;
    patch({ isActive: !isActive }, isActive ? "Conta bloqueada" : "Conta ativada");
  }

  const button = "text-sm font-semibold border rounded-md px-3 py-1.5 transition-colors disabled:opacity-50";

  return (
    <div className="flex flex-col items-start md:items-end gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-slate-500">Ativar plano:</span>
        {PLAN_BUTTONS.map(({ value, label }) => (
          <button
            key={value}
            onClick={() => activate(value, label)}
            disabled={loading || activePlan === value}
            className={`${button} ${activePlan === value ? "bg-indigo-600 text-white border-indigo-600 !opacity-100" : "bg-white text-slate-700 hover:bg-indigo-50"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {isActive ? (
          <Badge variant="success" className="text-sm">Conta Ativa</Badge>
        ) : (
          <Badge variant="destructive" className="text-sm">Bloqueado</Badge>
        )}
        {!activePlan && (
          <button
            onClick={() => patch({ extendTrialDays: 15 }, "Teste estendido em 15 dias")}
            disabled={loading}
            className={`${button} bg-white text-slate-700 hover:bg-emerald-50`}
          >
            Dar mais 15 dias
          </button>
        )}
        <button
          onClick={toggleBlock}
          disabled={loading}
          className={`${button} bg-white text-slate-600 hover:text-red-500 hover:bg-slate-50`}
        >
          {isActive ? "Bloquear Lojista" : "Desbloquear Lojista"}
        </button>
      </div>
    </div>
  );
}
