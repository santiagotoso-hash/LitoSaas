/**
 * Datas de "pago até". Tudo em dias de calendário no fuso de São Paulo:
 * o servidor roda em UTC e não pode marcar ninguém como atrasado às 21h
 * do dia do vencimento.
 */
const TZ = "America/Sao_Paulo";
const DAY_MS = 86_400_000;

/** Data de calendário em São Paulo, no formato YYYY-MM-DD. */
export function toDay(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(date);
}

/** Instante que representa "pago até o fim deste dia" (Brasília, UTC-3). */
export function fromDay(day: string): Date {
  return new Date(`${day}T23:59:59-03:00`);
}

export function isValidDay(day: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = fromDay(day);
  return !Number.isNaN(date.getTime()) && toDay(date) === day;
}

/** Soma um mês. 31/01 vira 28/02 (ou 29), em vez de pular para março. */
export function addMonth(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const lastOfNext = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d, lastOfNext))).toISOString().slice(0, 10);
}

export function formatDay(day: string): string {
  return day.split("-").reverse().join("/");
}

export type PaymentStatus =
  | { kind: "ok"; days: number }
  | { kind: "due-soon"; days: number }
  | { kind: "late"; days: number };

export const DUE_SOON_DAYS = 7;

export function paymentStatus(paidUntil: Date, now: Date = new Date()): PaymentStatus {
  const days = Math.round((Date.parse(toDay(paidUntil)) - Date.parse(toDay(now))) / DAY_MS);
  if (days < 0) return { kind: "late", days: -days };
  return { kind: days <= DUE_SOON_DAYS ? "due-soon" : "ok", days };
}

export function describePayment(status: PaymentStatus): string {
  const n = status.days;
  const dias = n === 1 ? "1 dia" : `${n} dias`;
  if (status.kind === "late") return `Atrasada há ${dias}`;
  if (status.kind === "due-soon") return n === 0 ? "Vence hoje" : `Vence em ${dias}`;
  return "Em dia";
}

export function chargeMessage(store: string, day: string, status: PaymentStatus): string {
  const date = formatDay(day);
  let situation = `venceu em ${date}`;
  if (status.kind !== "late") situation = status.days === 0 ? "vence hoje" : `vence em ${date}`;
  return `Olá! Aqui é da LitoSaas. Passando para lembrar que a mensalidade do LitoSaas (${store}) ${situation}. Posso te enviar o Pix?`;
}

export const PAYMENT_COLORS: Record<PaymentStatus["kind"], string> = {
  ok: "text-green-700",
  "due-soon": "text-amber-700",
  late: "text-red-600",
};
