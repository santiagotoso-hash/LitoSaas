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
import { addMonth, fromDay, isValidDay, toDay } from "@/lib/plans/paid-until";
import { normalizePhone } from "@/lib/phone";
import { getTenantAccess } from "@/lib/plans/tenant-access";
import { z } from "zod";

const patchSchema = z.object({
  plan: z.enum(["FREE", "STARTER", "PRO", "ENTERPRISE"]).optional(),
  isActive: z.boolean().optional(),
  extendTrialDays: z.number().int().min(1).max(365).optional(),
  /** Define manualmente a data "pago até". */
  paidUntil: z.string().refine(isValidDay, "Data inválida").optional(),
  /** Registra um mês pago. Recebe a data que o admin estava vendo. */
  registerPayment: z.object({ expected: z.string() }).optional(),
  phone: z.string().optional(),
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

    const { plan, isActive, extendTrialDays, paidUntil, registerPayment } = parsed.data;
    const adminUserId = user.id;

    if (parsed.data.phone !== undefined) {
      const phone = normalizePhone(parsed.data.phone);
      if (!phone) {
        return NextResponse.json({ error: "WhatsApp inválido. Informe o DDD e o número." }, { status: 400 });
      }
      await prisma.tenant.update({ where: { id: tenantId }, data: { phone } });
    }

    if (paidUntil || registerPayment) {
      const access = await getTenantAccess(tenantId);
      const current = await prisma.subscription.findUnique({ where: { tenantId } });
      if (access.phase !== "active" || !current) {
        return NextResponse.json({ error: "Ative um plano para esta loja primeiro" }, { status: 409 });
      }

      if (paidUntil) {
        await prisma.subscription.update({
          where: { tenantId },
          data: { currentPeriodEnd: fromDay(paidUntil) },
        });
      } else if (registerPayment) {
        const day = toDay(current.currentPeriodEnd);
        const conflict = NextResponse.json(
          { error: "A data desta loja mudou. Atualize a página antes de registrar o pagamento." },
          { status: 409 }
        );
        if (day !== registerPayment.expected) return conflict;
        const saved = await prisma.$transaction(async (tx) => {
          // Condicional à data lida: dois cliques não viram dois meses.
          const { count } = await tx.subscription.updateMany({
            where: { tenantId, currentPeriodEnd: current.currentPeriodEnd },
            data: { currentPeriodEnd: fromDay(addMonth(day)), status: "ACTIVE" },
          });
          if (count === 0) return false;
          await tx.billingEvent.create({
            data: {
              tenantId,
              type: "PAYMENT_SUCCEEDED",
              gateway: "manual",
              status: "processed",
              amount: current.priceMonthly,
              payload: { adminId: adminUserId, paidUntil: addMonth(day) },
            },
          });
          return true;
        });
        if (!saved) return conflict;
      }
    }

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
      // Trocar de plano não mexe na data já paga; sair do teste começa um mês novo.
      const before = await getTenantAccess(tenantId);
      const existing = await prisma.subscription.findUnique({ where: { tenantId } });
      const periodEnd =
        before.phase === "active" && existing
          ? existing.currentPeriodEnd
          : fromDay(addMonth(toDay(new Date())));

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
