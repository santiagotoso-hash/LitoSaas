import prisma from "@/lib/db";
import { paymentStatus, type PaymentStatus } from "./paid-until";

export interface PaymentDue {
  tenantId: string;
  name: string;
  email: string | null;
  phone: string | null;
  paidUntil: Date;
  status: PaymentStatus;
}

/** Lojas pagantes com o pagamento atrasado ou vencendo nos próximos dias. */
export async function getPaymentsDue(): Promise<PaymentDue[]> {
  const subs = await prisma.subscription.findMany({
    where: {
      status: { notIn: ["CANCELED", "TRIALING"] },
      OR: [{ plan: { in: ["STARTER", "PRO"] } }, { plan: "FREE", priceMonthly: { gt: 0 } }],
      tenant: { users: { none: { role: "SUPERADMIN" } } },
    },
    select: {
      tenantId: true,
      currentPeriodEnd: true,
      tenant: {
        select: {
          name: true,
          phone: true,
          users: { where: { role: "OWNER" }, select: { email: true }, take: 1 },
        },
      },
    },
    orderBy: { currentPeriodEnd: "asc" },
  });

  return subs
    .map((s) => ({
      tenantId: s.tenantId,
      name: s.tenant.name,
      email: s.tenant.users[0]?.email ?? null,
      phone: s.tenant.phone,
      paidUntil: s.currentPeriodEnd,
      status: paymentStatus(s.currentPeriodEnd),
    }))
    .filter((p) => p.status.kind !== "ok");
}
