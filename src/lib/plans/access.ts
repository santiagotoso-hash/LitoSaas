import type { PlanName, SubscriptionStatus } from "@prisma/client";

export const TRIAL_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export type AccessPhase = "trial" | "active" | "expired";

export interface Access {
  /** Plano (como está no banco) cujos limites valem. FREE = Start. */
  plan: PlanName;
  phase: AccessPhase;
  trialEndsAt: Date | null;
  daysLeft: number;
}

export interface AccessSubscription {
  plan: PlanName;
  status: SubscriptionStatus;
  trialEndsAt: Date | null;
  priceMonthly: unknown;
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

/**
 * Em que situação a loja está: em teste, pagando ou vencida.
 *
 * - Sem assinatura (ex.: conta criada via Google): teste contado do cadastro.
 * - FREE com preço 0: teste. FREE ativo com preço > 0: Start pago.
 * - STARTER / PRO / ENTERPRISE: pagando.
 * - Assinatura cancelada: vencida.
 */
export function resolveAccess(
  sub: AccessSubscription | null,
  tenantCreatedAt: Date,
  now: Date = new Date()
): Access {
  if (sub?.status === "CANCELED") {
    return { plan: "FREE", phase: "expired", trialEndsAt: null, daysLeft: 0 };
  }
  if (sub && sub.plan !== "FREE") {
    return { plan: sub.plan, phase: "active", trialEndsAt: null, daysLeft: 0 };
  }
  if (sub && sub.status !== "TRIALING" && Number(sub.priceMonthly) > 0) {
    return { plan: "FREE", phase: "active", trialEndsAt: null, daysLeft: 0 };
  }
  const trialEndsAt = sub?.trialEndsAt ?? addDays(tenantCreatedAt, TRIAL_DAYS);
  const left = trialEndsAt.getTime() - now.getTime();
  return {
    plan: "FREE",
    phase: left > 0 ? "trial" : "expired",
    trialEndsAt,
    daysLeft: Math.max(Math.ceil(left / DAY_MS), 0),
  };
}
