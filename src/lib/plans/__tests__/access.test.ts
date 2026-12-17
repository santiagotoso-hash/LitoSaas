import { describe, expect, it } from "vitest";
import { resolveAccess, type AccessSubscription } from "../access";

const now = new Date("2027-01-31T12:00:00Z");
const day = (n: number) => new Date(now.getTime() + n * 86_400_000);
const sub = (over: Partial<AccessSubscription>): AccessSubscription => ({
  plan: "FREE", status: "TRIALING", trialEndsAt: day(10), priceMonthly: 0, ...over,
});
const run = (s: AccessSubscription | null, created = day(-5)) => resolveAccess(s, created, now);

describe("resolveAccess", () => {
  it("conta os dias que faltam no teste", () => {
    expect(run(sub({}))).toMatchObject({ phase: "trial", daysLeft: 10 });
  });
  it("arredonda para cima no último dia", () => {
    expect(run(sub({ trialEndsAt: day(0.2) }))).toMatchObject({ phase: "trial", daysLeft: 1 });
  });
  it("vence quando a data passa", () => {
    expect(run(sub({ trialEndsAt: day(-1) }))).toMatchObject({ phase: "expired", daysLeft: 0 });
  });
  it("sem assinatura, conta 30 dias a partir do cadastro", () => {
    expect(run(null, day(-5))).toMatchObject({ phase: "trial", daysLeft: 25 });
    expect(run(null, day(-31))).toMatchObject({ phase: "expired" });
  });
  it("Start pago não vence", () => {
    expect(run(sub({ status: "ACTIVE", priceMonthly: 79, trialEndsAt: day(-90) }))).toMatchObject({ plan: "FREE", phase: "active" });
  });
  it("o antigo Free (ativo, preço 0) é tratado como teste", () => {
    expect(run(sub({ status: "ACTIVE", trialEndsAt: null }), day(-40))).toMatchObject({ phase: "expired" });
  });
  it.each(["STARTER", "PRO", "ENTERPRISE"] as const)("%s está ativo", (plan) => {
    expect(run(sub({ plan, status: "ACTIVE" }))).toMatchObject({ plan, phase: "active" });
  });
  it("cancelada fica vencida", () => {
    expect(run(sub({ plan: "PRO", status: "CANCELED" }))).toMatchObject({ plan: "FREE", phase: "expired" });
  });
});
