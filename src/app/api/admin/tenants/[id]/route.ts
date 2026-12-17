import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/db";
import { AdminService } from "@/services/admin.service";
import { logger } from "@/lib/logger";
import type { SessionUser } from "@/types";
import { PlanName } from "@prisma/client";
import { PLAN_DETAILS } from "@/constants/plans";
import { addDays } from "@/lib/plans/access";
import { getTenantAccess } from "@/lib/plans/tenant-access";
import { z } from "zod";

const patchSchema = z.object({
  plan: z.enum(["FREE", "STARTER", "PRO", "ENTERPRISE"]).optional(),
  isActive: z.boolean().optional(),
  extendTrialDays: z.number().int().min(1).max(365).optional(),
});

/**
 * PATCH /api/admin/tenants/:id
 *
 * Atualiza dados administrativos de um tenant: plano e/ou status ativo.
 * Defesa em profundidade — o middleware já barra não-SUPERADMIN, mas
 * o handler também valida a sessão para não depender só dele.
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    const user = session?.user as SessionUser | undefined;

    if (!session || user?.role !== "SUPERADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id: tenantId } = await params;
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const { plan, isActive, extendTrialDays } = parsed.data;
    const adminUserId = user.id;

    if (extendTrialDays) {
      const access = await getTenantAccess(tenantId);
      if (access.phase === "active") {
        return NextResponse.json({ error: "Esta loja já tem um plano ativo" }, { status: 409 });
      }
      // Soma a partir do fim atual; se o teste já venceu, a partir de hoje.
      const now = new Date();
      const base = access.trialEndsAt && access.trialEndsAt > now ? access.trialEndsAt : now;
      const trialEndsAt = addDays(base, extendTrialDays);
      const trial = {
        plan: "FREE" as const,
        status: "TRIALING" as const,
        trialEndsAt,
        currentPeriodEnd: trialEndsAt,
        priceMonthly: 0,
        canceledAt: null,
        cancelReason: null,
      };
      await prisma.subscription.upsert({
        where: { tenantId },
        create: { tenantId, ...trial },
        update: trial,
      });
    }

    // Bloqueio/desbloqueio
    if (typeof isActive === "boolean") {
      await AdminService.blockTenant(tenantId, !isActive, adminUserId);
    }

    // Mudança de plano (sincroniza tenant + subscription + audit)
    if (plan) {
      const planUpper = plan as PlanName;

      await prisma.tenant.update({
        where: { id: tenantId },
        data: { plan: planUpper },
      });

      const priceMonthly = PLAN_DETAILS[planUpper].priceMonthly;
      const periodEnd = new Date();
      periodEnd.setMonth(periodEnd.getMonth() + 1);

      await prisma.subscription.upsert({
        where: { tenantId },
        create: {
          tenantId,
          plan: planUpper,
          status: "ACTIVE",
          priceMonthly,
          currentPeriodEnd: periodEnd,
        },
        update: {
          plan: planUpper,
          status: "ACTIVE",
          priceMonthly,
          currentPeriodEnd: periodEnd,
          canceledAt: null,
          cancelReason: null,
        },
      });

      await prisma.billingEvent.create({
        data: {
          tenantId,
          type: "SUBSCRIPTION_UPGRADED",
          gateway: "manual",
          status: "processed",
          payload: { newPlan: planUpper, adminId: adminUserId },
        },
      });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error({ err }, "[Admin Tenants PATCH] Erro inesperado");
    return NextResponse.json({ error: "Erro interno no servidor" }, { status: 500 });
  }
}
