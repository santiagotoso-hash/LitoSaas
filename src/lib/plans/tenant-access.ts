import prisma from "@/lib/db";
import { resolveAccess, type Access } from "./access";

export async function getTenantAccess(tenantId: string): Promise<Access> {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: {
      createdAt: true,
      subscription: {
        select: { plan: true, status: true, trialEndsAt: true, priceMonthly: true },
      },
      users: { where: { role: "SUPERADMIN" }, select: { id: true }, take: 1 },
    },
  });
  if (!tenant) return resolveAccess(null, new Date(0));
  // A loja do dono do SaaS nunca vence.
  if (tenant.users.length > 0) {
    return { plan: "ENTERPRISE", phase: "active", trialEndsAt: null, daysLeft: 0 };
  }
  return resolveAccess(tenant.subscription, tenant.createdAt);
}
