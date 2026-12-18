import { describe, expect, it } from "vitest";
import { trialReminderBucket } from "../trial-reminder";
import type { Access } from "@/lib/plans/access";

const now = new Date("2026-06-10T12:00:00Z");
const trial = (daysLeft: number): Access => ({
  plan: "FREE", phase: "trial", daysLeft, trialEndsAt: new Date(now.getTime() + daysLeft * 86400000),
});
const expired = (daysAgo: number): Access => ({
  plan: "FREE", phase: "expired", daysLeft: 0, trialEndsAt: new Date(now.getTime() - daysAgo * 86400000),
});

describe("trialReminderBucket", () => {
  it("não avisa com mais de 7 dias", () => {
    expect(trialReminderBucket(trial(30), now)).toBeNull();
    expect(trialReminderBucket(trial(8), now)).toBeNull();
  });
  it("usa faixas de 7, 3 e 1 dia", () => {
    expect(trialReminderBucket(trial(7), now)).toBe("7");
    expect(trialReminderBucket(trial(4), now)).toBe("7");
    expect(trialReminderBucket(trial(3), now)).toBe("3");
    expect(trialReminderBucket(trial(2), now)).toBe("3");
    expect(trialReminderBucket(trial(1), now)).toBe("1");
  });
  it("avisa que venceu só nos primeiros 3 dias", () => {
    expect(trialReminderBucket(expired(0.1), now)).toBe("expired");
    expect(trialReminderBucket(expired(3), now)).toBe("expired");
    expect(trialReminderBucket(expired(10), now)).toBeNull();
  });
  it("quem paga não recebe aviso de teste", () => {
    expect(trialReminderBucket({ plan: "PRO", phase: "active", daysLeft: 0, trialEndsAt: null }, now)).toBeNull();
  });
});
