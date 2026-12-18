import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { resolveAccess } from "@/lib/plans/access";
import { trialReminderBucket } from "@/lib/emails/trial-reminder";
import { trialReminderEmail } from "@/lib/emails/templates";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET /api/cron/trial-reminders — roda uma vez por dia (vercel.json).
 * Avisa o dono da loja quando o teste está acabando ou acabou, uma vez por faixa.
 * A Vercel manda "Authorization: Bearer <CRON_SECRET>"; sem o segredo configurado, recusa tudo.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isEmailConfigured()) {
    return NextResponse.json({ skipped: "email não configurado" });
  }

  const tenants = await prisma.tenant.findMany({
    where: { isActive: true, users: { none: { role: "SUPERADMIN" } } },
    select: {
      id: true,
      name: true,
      createdAt: true,
      subscription: { select: { plan: true, status: true, trialEndsAt: true, priceMonthly: true } },
      users: { where: { role: "OWNER", isActive: true }, select: { id: true, email: true, name: true }, orderBy: { createdAt: "asc" }, take: 1 },
    },
  });

  let sent = 0;
  let failed = 0;
  for (const tenant of tenants) {
    const owner = tenant.users[0];
    if (!owner) continue;
    const access = resolveAccess(tenant.subscription, tenant.createdAt);
    const bucket = trialReminderBucket(access);
    if (!bucket) continue;

    const action = `EMAIL_TRIAL_${bucket.toUpperCase()}`;
    // Marca antes de enviar: se o envio falhar, tentamos de novo no dia seguinte (apagamos a marca).
    const already = await prisma.activityLog.findFirst({ where: { tenantId: tenant.id, action }, select: { id: true } });
    if (already) continue;
    const mark = await prisma.activityLog.create({
      data: { tenantId: tenant.id, userId: owner.id, action, entity: "Tenant", entityId: tenant.id },
    });
    try {
      await sendEmail({ to: owner.email, ...trialReminderEmail(owner.name ?? tenant.name, bucket, access.daysLeft) });
      sent++;
    } catch (err) {
      failed++;
      await prisma.activityLog.delete({ where: { id: mark.id } }).catch(() => {});
      logger.error({ err, tenantId: tenant.id }, "[Cron] Falha ao enviar aviso de teste");
    }
  }
  return NextResponse.json({ checked: tenants.length, sent, failed });
}
