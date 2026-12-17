import { PlanName } from "@prisma/client";
import { PLANS, type PlanDefinition } from "@/lib/plans";

export interface PlanLimits {
  maxProducts: number;
  maxUsers: number;
  maxSalesPerMonth: number;
  maxIntegrations: number;
  features: string[];
  priceMonthly: number;
}

/** Valor usado para "ilimitado" (a UI mostra ∞ a partir dele). */
export const UNLIMITED = 999999;

function fromPlan(plan: PlanDefinition, features: string[]): PlanLimits {
  return {
    maxProducts: plan.maxProducts ?? UNLIMITED,
    maxUsers: plan.maxUsers,
    maxSalesPerMonth: plan.maxSalesPerMonth ?? UNLIMITED,
    maxIntegrations: 0,
    features,
    priceMonthly: (plan.price ?? 0) / 100,
  };
}

/**
 * Limites por plano do banco. Os números vêm de `PLANS` (@/lib/plans), que é
 * o que a página de preços mostra: altere lá, nunca aqui.
 */
export const PLAN_DETAILS: Record<PlanName, PlanLimits> = {
  FREE: fromPlan(PLANS.start, ["Dashboard básico", "Controle de estoque"]),
  STARTER: fromPlan(PLANS.basic, ["Exportação Excel"]),
  PRO: fromPlan(PLANS.pro, ["Exportação Excel", "Relatórios avançados", "Alertas inteligentes"]),
  // Não é vendido. Mantido para contas liberadas manualmente.
  ENTERPRISE: {
    ...fromPlan(PLANS.pro, ["Conta sem limites"]),
    maxUsers: UNLIMITED,
    priceMonthly: 0,
  },
};
