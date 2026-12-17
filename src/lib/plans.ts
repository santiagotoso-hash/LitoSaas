import { prisma } from "@/lib/db";
import { getTenantAccess } from "@/lib/plans/tenant-access";

// ─── DEFINIÇÃO DOS PLANOS ─────────────────────────────────────

export type PlanKey = "start" | "basic" | "pro";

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
  start: {
    key: "start",
    name: "Start",
    price: 7900,
    priceLabel: "R$ 79/mês",
    description: "Para controlar estoque e vendas",
    highlighted: false,
    cta: "Testar 30 dias grátis",
    maxProducts: 200,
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

// O banco guarda FREE/STARTER/PRO/ENTERPRISE; a página de preços, start/basic/pro.
// FREE é o Start: em teste por 30 dias, depois pago (ver plans/access.ts).
const DB_PLAN_TO_KEY: Record<string, PlanKey> = {
  FREE: "start",
  STARTER: "basic",
  PRO: "pro",
  ENTERPRISE: "pro",
};

export function getPlanLimits(plan: string): PlanDefinition {
  if (plan === "ENTERPRISE") return { ...PLANS.pro, name: "Enterprise", maxUsers: 999999 };
  return PLANS[DB_PLAN_TO_KEY[plan] ?? "start"];
}

// ─── VERIFICAÇÕES DE LIMITE ──────────────────────────────────

export async function getTenantUsage(tenantId: string) {
  const access = await getTenantAccess(tenantId);
  const planKey = DB_PLAN_TO_KEY[access.plan] ?? "start";
  const limits = getPlanLimits(access.plan);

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
    access: { phase: access.phase, daysLeft: access.daysLeft },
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
