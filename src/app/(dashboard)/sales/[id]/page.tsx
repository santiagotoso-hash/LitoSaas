"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { SaleWithItems } from "@/types";
import { paymentMethodLabel } from "@/lib/payment-methods";
import { useSession } from "next-auth/react";
import { OpenSalePanel } from "@/components/sales/OpenSalePanel";

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Em aberto", PAID: "Pago", SHIPPED: "Enviado",
  DELIVERED: "Entregue", CANCELLED: "Cancelado", REFUNDED: "Reembolsado",
};

async function fetchSale(id: string): Promise<SaleWithItems> {
  const res = await fetch(`/api/sales/${id}`);
  const result = await res.json();
  if (!res.ok) throw new Error(result.error ?? "Erro ao carregar a venda");
  return result.data;
}

export default function SaleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: session } = useSession();
  const role = (session?.user as { role?: string } | undefined)?.role;
  const canCancel = role === "OWNER" || role === "ADMIN" || role === "SUPERADMIN";
  const { data: sale, isLoading, error } = useQuery({
    queryKey: ["sale", id],
    queryFn: () => fetchSale(id),
    retry: false,
  });

  return (
    <div className="space-y-6 max-w-3xl">
      <Link href="/sales" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="w-3.5 h-3.5" /> Vendas
      </Link>

      {isLoading && <div className="h-40 bg-muted animate-pulse rounded-xl" />}
      {error && <p className="text-sm text-muted-foreground">{(error as Error).message}</p>}

      {sale && (
        <>
          <div>
            <h1 className="text-2xl font-bold text-foreground">{sale.label || sale.customerName || "Venda sem identificação"}</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {sale.label && sale.customerName ? `${sale.customerName} · ` : ""}{formatDate(sale.saleDate)} · {sale.status === "PENDING" ? "A receber" : paymentMethodLabel(sale.paymentMethod)} · {STATUS_LABELS[sale.status] ?? sale.status}
            </p>
            {(sale.customer?.phone || sale.customer?.email) && (
              <p className="text-sm text-muted-foreground mt-1">
                {[sale.customer.phone, sale.customer.email].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>

          <div className="bg-card border border-border rounded-xl overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  {["Produto", "Qtd.", "Preço unit.", "Custo unit.", "Total", "Lucro"].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sale.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{item.product.name}</p>
                    </td>
                    <td className="px-4 py-3">{item.quantity}</td>
                    <td className="px-4 py-3">{formatCurrency(item.unitPrice)}</td>
                    <td className="px-4 py-3 text-muted-foreground">{formatCurrency(item.unitCost)}</td>
                    <td className="px-4 py-3 font-semibold text-foreground">{formatCurrency(item.totalPrice)}</td>
                    <td className="px-4 py-3 text-green-600 dark:text-green-400">{formatCurrency(item.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-card border border-border rounded-xl p-5 space-y-2 text-sm">
            <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>{formatCurrency(sale.subtotal)}</span></div>
            <div className="flex justify-between text-muted-foreground"><span>Desconto</span><span>- {formatCurrency(sale.discount)}</span></div>
            <div className="flex justify-between text-muted-foreground"><span>Frete</span><span>+ {formatCurrency(sale.shippingCost)}</span></div>
            <div className="flex justify-between pt-2 border-t border-border text-base font-bold text-foreground"><span>Total</span><span>{formatCurrency(sale.totalAmount)}</span></div>
            {sale.tipAmount > 0 && (
              <>
                <div className="flex justify-between text-muted-foreground"><span>Gorjeta{sale.tipPercent ? ` (${sale.tipPercent}%)` : ""}</span><span>+ {formatCurrency(sale.tipAmount)}</span></div>
                <div className="flex justify-between font-bold text-foreground"><span>Total a pagar</span><span>{formatCurrency(sale.totalAmount + sale.tipAmount)}</span></div>
              </>
            )}
            <div className="flex justify-between font-medium text-green-600 dark:text-green-400"><span>Lucro</span><span>{formatCurrency(sale.profit)}</span></div>
          </div>

          {sale.status === "PENDING" && (
            <OpenSalePanel saleId={sale.id} total={sale.totalAmount} base={sale.subtotal - sale.discount} tipPercent={sale.tipPercent} canCancel={canCancel} />
          )}

          {sale.notes && (
            <div className="bg-card border border-border rounded-xl p-5">
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Observações</h2>
              <p className="text-sm text-foreground whitespace-pre-wrap">{sale.notes}</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
