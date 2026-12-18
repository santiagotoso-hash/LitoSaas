import type { Access } from "@/lib/plans/access";

export type TrialReminderBucket = "7" | "3" | "1" | "expired";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Depois de quantos dias do vencimento paramos de avisar. */
const EXPIRED_WINDOW_DAYS = 3;

/**
 * Qual aviso de fim de teste cabe agora (ou null). Faixas, não dias exatos:
 * se o envio diário falhar num dia, o aviso sai no seguinte.
 */
export function trialReminderBucket(access: Access, now: Date = new Date()): TrialReminderBucket | null {
  if (access.phase === "trial") {
    if (access.daysLeft <= 1) return "1";
    if (access.daysLeft <= 3) return "3";
    if (access.daysLeft <= 7) return "7";
    return null;
  }
  if (access.phase === "expired" && access.trialEndsAt) {
    const since = now.getTime() - access.trialEndsAt.getTime();
    return since >= 0 && since <= EXPIRED_WINDOW_DAYS * DAY_MS ? "expired" : null;
  }
  return null;
}
