import Link from "next/link";
import { getPaymentsDue } from "@/lib/plans/payments-due";

export async function PaymentsDueBanner() {
  const due = await getPaymentsDue();
  if (due.length === 0) return null;

  const late = due.filter((d) => d.status.kind === "late").length;
  const soon = due.length - late;
  const parts = [
    late > 0 && `${late} ${late === 1 ? "loja com pagamento atrasado" : "lojas com pagamento atrasado"}`,
    soon > 0 && `${soon} ${soon === 1 ? "vencendo" : "vencendo"} nos próximos 7 dias`,
  ].filter(Boolean);

  return (
    <div role="status" data-testid="payments-banner" className={`flex flex-wrap items-center justify-between gap-2 px-6 py-2.5 border-b text-sm ${late > 0 ? "bg-red-50 text-red-900 border-red-200" : "bg-amber-50 text-amber-900 border-amber-200"}`}>
      <span className="font-medium">{parts.join(" · ")}</span>
      <Link href="/admin" className="shrink-0 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700">
        Ver quem cobrar
      </Link>
    </div>
  );
}
