"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/utils";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS } from "@/lib/payment-methods";
import { calcTip } from "@/lib/recipe";

type ProductOption = { id: string; name: string; stockQuantity: number; trackStock: boolean; salePrice: number };

const inputClass =
  "w-full mt-1 px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50";
const labelClass = "text-xs font-medium text-muted-foreground";

async function fetchProducts(): Promise<ProductOption[]> {
  const res = await fetch("/api/products?limit=1000");
  if (!res.ok) throw new Error("Erro ao carregar produtos");
  return (await res.json()).data;
}

/** Ações de uma venda em aberto: acrescentar produtos, receber o pagamento ou cancelar. */
export function OpenSalePanel({ saleId, total, base, tipPercent, canCancel }: { saleId: string; total: number; base: number; tipPercent: number | null; canCancel: boolean }) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("");
  const [tip, setTip] = useState(tipPercent ? String(tipPercent) : "");
  const tipPct = Number(tip) || 0;
  const tipValue = calcTip(base, tipPct);
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unitPrice, setUnitPrice] = useState("");

  const { data: products } = useQuery({ queryKey: ["products-for-sale"], queryFn: fetchProducts, staleTime: 0 });
  const product = products?.find((p) => p.id === productId);

  async function send(body: object, successMessage: string): Promise<boolean> {
    setBusy(true);
    try {
      const res = await fetch(`/api/sales/${saleId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await res.json().catch(() => null);
      if (!res.ok || !result?.success) throw new Error(result?.error ?? "Não foi possível concluir");
      toast.success(successMessage);
      for (const key of ["sale", "sales", "products", "products-list", "products-for-sale"]) {
        queryClient.invalidateQueries({ queryKey: [key] });
      }
      return true;
    } catch (err) {
      toast.error((err as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    if (product.trackStock && Number(quantity) > product.stockQuantity) {
      return void toast.error(`Estoque insuficiente para "${product.name}": disponível ${product.stockQuantity}`);
    }
    const ok = await send(
      { action: "addItems", items: [{ productId, quantity: Number(quantity), unitPrice: Number(unitPrice) }] },
      "Produto acrescentado. Estoque atualizado."
    );
    if (ok) {
      setProductId("");
      setQuantity("1");
      setUnitPrice("");
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={addItem} className="bg-card border border-border rounded-xl p-5 space-y-3">
        <h2 className="text-sm font-semibold text-foreground">Acrescentar produto</h2>
        <div className="grid grid-cols-12 gap-3 items-end">
          <label className="col-span-12 md:col-span-6">
            <span className={labelClass}>Produto</span>
            <select required value={productId} className={inputClass}
              onChange={(e) => {
                setProductId(e.target.value);
                setUnitPrice(products?.find((p) => p.id === e.target.value)?.salePrice.toFixed(2) ?? "");
              }}>
              <option value="">Selecione...</option>
              {products?.map((p) => (
                <option key={p.id} value={p.id} disabled={p.trackStock && p.stockQuantity === 0}>
                  {p.name} — {!p.trackStock ? "preparado na hora" : p.stockQuantity === 0 ? "sem estoque" : `${p.stockQuantity} em estoque`}
                </option>
              ))}
            </select>
          </label>
          <label className="col-span-5 md:col-span-2">
            <span className={labelClass}>Qtd.</span>
            <input type="number" required min="1" step="1" max={product?.trackStock ? product.stockQuantity : undefined} value={quantity}
              onChange={(e) => setQuantity(e.target.value)} className={inputClass} />
          </label>
          <label className="col-span-7 md:col-span-2">
            <span className={labelClass}>Preço unit. (R$)</span>
            <input type="number" required min="0" step="0.01" value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)} className={inputClass} />
          </label>
          <div className="col-span-12 md:col-span-2">
            <button disabled={busy || !productId} className="w-full px-3 py-2 text-sm bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 disabled:opacity-50">
              Acrescentar
            </button>
          </div>
        </div>
      </form>

      <div className="bg-card border border-amber-300 rounded-xl p-5 space-y-3">
        <h2 className="text-sm font-semibold text-foreground">Receber pagamento · {formatCurrency(total + tipValue)}</h2>
        <div className="flex flex-wrap items-end gap-3">
          <label className="w-36">
            <span className={labelClass}>Gorjeta (%)</span>
            <div className="flex items-center gap-1">
              <input type="number" min="0" max="100" step="0.5" value={tip} placeholder="0" onChange={(e) => setTip(e.target.value)} className={inputClass} />
              <button type="button" onClick={() => setTip("10")} className="mt-1 px-2 py-2 text-xs border border-border rounded-lg hover:bg-muted whitespace-nowrap">10%</button>
            </div>
          </label>
          <label className="flex-1 min-w-48">
            <span className={labelClass}>Forma de pagamento</span>
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className={inputClass}>
              <option value="">Selecione...</option>
              {PAYMENT_METHODS.map((value) => <option key={value} value={value}>{PAYMENT_METHOD_LABELS[value]}</option>)}
            </select>
          </label>
          <button type="button" disabled={busy || !paymentMethod}
            onClick={() => send({ action: "pay", paymentMethod, tipPercent: Math.min(Math.max(tipPct, 0), 100) }, "Pagamento recebido. Venda concluída.")}
            className="px-4 py-2 text-sm bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:opacity-50">
            Receber pagamento
          </button>
          {canCancel && (
            <button type="button" disabled={busy}
              onClick={() => {
                if (window.confirm("Cancelar esta venda em aberto? Os produtos voltam para o estoque.")) {
                  void send({ action: "cancel" }, "Venda cancelada. Produtos devolvidos ao estoque.");
                }
              }}
              className="px-4 py-2 text-sm border border-red-300 text-red-700 rounded-lg font-medium hover:bg-red-50 disabled:opacity-50">
              Cancelar venda
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
