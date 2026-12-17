import { prisma } from "@/lib/db";

// ─── DEFINIÇÃO DOS PLANOS ─────────────────────────────────────

export type PlanKey = "free" | "basic" | "pro";

export interface PlanLimits {
  maxProducts: number | null;     // null = ilimitado
  maxSalesPerMonth: number | null;
  maxUsers: number;
  maxNfePerMonth: number;         // 0 = sem emissão de NF-e
  features: PlanFeatures;
}

export interface PlanFeatures {
  excelExport: boolean;
  advancedReports: boolean;
  smartAlerts: boolean;
  multiStore: boolean;
  prioritySupport: boolean;
  apiAccess: boolean;
}

export interface PlanDefinition extends PlanLimits {
  key: PlanKey;
  name: string;
  price: number | null;      // null = preço customizado
  priceLabel: string;
  description: string;
  highlighted: boolean;
  cta: string;
}

export const PLANS: Record<PlanKey, PlanDefinition> = {
  free: {
    key: "free",
    name: "Free",
    price: 0,
    priceLabel: "R$ 0",
    description: "Para começar a organizar seu negócio",
    highlighted: false,
    cta: "Começar grátis",
    maxProducts: 100,
    maxSalesPerMonth: 500,
    maxUsers: 1,
    maxNfePerMonth: 0,
    features: {
      excelExport: false,
      advancedReports: false,
      smartAlerts: false,
      multiStore: false,
      prioritySupport: false,
      apiAccess: false,
    },
  },
  basic: {
    key: "basic",
    name: "Basic",
    price: 12990,
    priceLabel: "R$ 129,90/mês",
    description: "Para quem está crescendo",
    highlighted: false,
    cta: "Assinar Basic",
    maxProducts: 500,
    maxSalesPerMonth: 2000,
    maxUsers: 2,
    maxNfePerMonth: 200,
    features: {
      excelExport: true,
      advancedReports: false,
      smartAlerts: false,
      multiStore: false,
      prioritySupport: false,
      apiAccess: false,
    },
  },
  pro: {
    key: "pro",
    name: "Pro",
    price: 25990,
    priceLabel: "R$ 259,90/mês",
    description: "Para vendedores sérios",
    highlighted: true,
    cta: "Assinar Pro",
    maxProducts: null,
    maxSalesPerMonth: null,
    maxUsers: 5,
    maxNfePerMonth: 1000,
    features: {
      excelExport: true,
      advancedReports: true,
      smartAlerts: true,
      multiStore: false,
      prioritySupport: false,
      apiAccess: false,
    },
  },
};

// O banco guarda FREE/STARTER/PRO/ENTERPRISE; a página de preços, free/basic/pro.
const DB_PLAN_TO_KEY: Record<string, PlanKey> = {
  FREE: "free",
  STARTER: "basic",
  PRO: "pro",
  ENTERPRISE: "pro",
};

export function getPlanLimits(plan: string): PlanDefinition {
  if (plan === "ENTERPRISE") return { ...PLANS.pro, name: "Enterprise", maxUsers: 999999 };
  return PLANS[DB_PLAN_TO_KEY[plan] ?? "free"];
}

/** Plano em vigor: o da assinatura. Sem assinatura ou cancelada = Free. */
async function getEffectivePlan(tenantId: string): Promise<string> {
  const sub = await prisma.subscription.findUnique({
    where: { tenantId },
    select: { plan: true, status: true },
  });
  return !sub || sub.status === "CANCELED" ? "FREE" : sub.plan;
}

// ─── VERIFICAÇÕES DE LIMITE ──────────────────────────────────

export async function checkProductLimit(tenantId: string): Promise<{
  allowed: boolean;
  current: number;
  limit: number | null;
  planKey: string;
}> {
  const dbPlan = await getEffectivePlan(tenantId);
  const planKey = DB_PLAN_TO_KEY[dbPlan] ?? "free";
  const limits = getPlanLimits(dbPlan);

  if (limits.maxProducts === null) {
    return { allowed: true, current: 0, limit: null, planKey };
  }

  const current = await prisma.product.count({
    where: { tenantId, deletedAt: null },
  });

  return {
    allowed: current < limits.maxProducts,
    current,
    limit: limits.maxProducts,
    planKey,
  };
}

export async function checkSalesMonthlyLimit(tenantId: string): Promise<{
  allowed: boolean;
  current: number;
  limit: number | null;
  planKey: string;
}> {
  const dbPlan = await getEffectivePlan(tenantId);
  const planKey = DB_PLAN_TO_KEY[dbPlan] ?? "free";
  const limits = getPlanLimits(dbPlan);

  if (limits.maxSalesPerMonth === null) {
    return { allowed: true, current: 0, limit: null, planKey };
  }

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const current = await prisma.sale.count({
    where: {
      tenantId,
      createdAt: { gte: startOfMonth },
    },
  });

  return {
    allowed: current < limits.maxSalesPerMonth,
    current,
    limit: limits.maxSalesPerMonth,
    planKey,
  };
}

export async function getTenantUsage(tenantId: string) {
  const dbPlan = await getEffectivePlan(tenantId);
  const planKey = DB_PLAN_TO_KEY[dbPlan] ?? "free";
  const limits = getPlanLimits(dbPlan);

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const [productCount, salesCount] = await Promise.all([
    prisma.product.count({ where: { tenantId, deletedAt: null } }),
    prisma.sale.count({ where: { tenantId, createdAt: { gte: startOfMonth } } }),
  ]);

  return {
    planKey,
    plan: limits,
    usage: {
      products: {
        current: productCount,
        limit: limits.maxProducts,
        percentage: limits.maxProducts
          ? Math.min(Math.round((productCount / limits.maxProducts) * 100), 100)
          : 0,
      },
      salesMonth: {
        current: salesCount,
        limit: limits.maxSalesPerMonth,
        percentage: limits.maxSalesPerMonth
          ? Math.min(Math.round((salesCount / limits.maxSalesPerMonth) * 100), 100)
          : 0,
      },
    },
  };
}
