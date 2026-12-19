"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { calcTip } from "@/lib/recipe";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS } from "@/lib/payment-methods";
import { CustomerFormModal, fetchCustomers } from "@/components/customers/CustomerFormModal";

type ProductOption = {
  id: string;
  name: string;
  /** Quantas unidades dá para fazer com a matéria-prima em estoque (null = sem ficha técnica). */
  available: number | null;
  costPrice: number;
  salePrice: number;
};

type Row = { key: number; productId: string; quantity: string; unitPrice: string };

const inputClass =
  "w-full mt-1 px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50";
const labelClass = "text-xs font-medium text-muted-foreground";

async function fetchProducts(): Promise<ProductOption[]> {
  const res = await fetch("/api/products?kind=menu&limit=1000");
  if (!res.ok) throw new Error("Erro ao carregar o cardápio");
  return (await res.json()).data;
}

export default function NewSalePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const nextKey = useRef(1);

  const [rows, setRows] = useState<Row[]>([{ key: 0, productId: "", quantity: "1", unitPrice: "" }]);
  const [customerId, setCustomerId] = useState("");
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [label, setLabel] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [openSale, setOpenSale] = useState(false);
  const [discount, setDiscount] = useState("");
  const [shippingCost, setShippingCost] = useState("");
  const [tipEnabled, setTipEnabled] = useState(false);
  const [tipPercent, setTipPercent] = useState("10");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: products, isLoading, isError } = useQuery({
    queryKey: ["products-for-sale"],
    queryFn: fetchProducts,
    staleTime: 0,
  });

  const { data: customerData } = useQuery({
    queryKey: ["customers", ""],
    queryFn: () => fetchCustomers(),
  });

  const findProduct = (id: string) => products?.find((p) => p.id === id);
  const updateRow = (key: number, patch: Partial<Row>) =>
    setRows((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  let subtotal = 0;
  let cost = 0;
  for (const row of rows) {
    const product = findProduct(row.productId);
    if (!product) continue;
    const quantity = Number(row.quantity) || 0;
    subtotal += quantity * (Number(row.unitPrice) || 0);
    cost += quantity * product.costPrice;
  }
  const discountValue = Number(discount) || 0;
  const shippingValue = Number(shippingCost) || 0;
  const total = subtotal - discountValue + shippingValue;
  const tipPercentValue = tipEnabled ? Number(tipPercent) || 0 : 0;
  const tipValue = calcTip(subtotal - discountValue, tipPercentValue);
  const profit = subtotal - cost - discountValue;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    for (const row of rows) {
      const product = findProduct(row.productId);
      if (!product) return void toast.error("Selecione o produto em todos os itens");
      if (product.available !== null && Number(row.quantity) > product.available) {
        return void toast.error(`Ingredientes insuficientes para "${product.name}": dá para fazer ${product.available}`);
      }
    }
    if (discountValue > subtotal) return void toast.error("O desconto não pode ser maior que o subtotal");
    if (tipEnabled && (tipPercentValue < 0 || tipPercentValue > 100)) return void toast.error("A gorjeta deve ficar entre 0% e 100%");

    setSaving(true);
    try {
      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: label.trim(),
          paymentMethod: openSale ? undefined : paymentMethod,
          status: openSale ? "PENDING" : "PAID",
          customerId: customerId || undefined,
          notes: notes.trim() || undefined,
          discount: discountValue,
          shippingCost: shippingValue,
          tipPercent: tipEnabled ? tipPercentValue : undefined,
          items: rows.map((r) => ({
            productId: r.productId,
            quantity: Number(r.quantity),
            unitPrice: Number(r.unitPrice),
          })),
        }),
      });
      const result = await res.json();
      if (!result.success) throw new Error(result.error);
      toast.success(openSale ? "Venda aberta! Estoque atualizado. Receba o pagamento quando o cliente pagar." : "Venda registrada! Estoque atualizado.");
      for (const key of ["sales", "products", "products-list", "products-for-sale"]) {
        queryClient.invalidateQueries({ queryKey: [key] });
      }
      router.push(`/sales/${result.data.id}`);
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <Link href="/sales" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-3.5 h-3.5" /> Vendas
        </Link>
        <h1 className="text-2xl font-bold text-foreground mt-1">Nova venda</h1>
      </div>

      {isError && <p className="text-sm text-destructive">Não foi possível carregar os produtos. Recarregue a página.</p>}
      {products?.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Você ainda não tem produtos. <Link href="/products" className="text-primary hover:underline">Cadastre um produto</Link> para poder vender.
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-card border border-border rounded-xl p-5 grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2 flex items-end gap-2">
            <label className="flex-1 min-w-0">
              <span className={labelClass}>Cliente</span>
              <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className={inputClass}>
                <option value="">Sem cliente</option>
                {customerData?.data.map((c) => (
                  <option key={c.id} value={c.id}>{c.phone ? `${c.name} — ${c.phone}` : c.name}</option>
                ))}
              </select>
            </label>
            <button type="button" onClick={() => setShowCustomerModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 text-white border-2 border-indigo-800 shadow-sm rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors whitespace-nowrap">
              <Plus className="w-4 h-4" /> Novo cliente
            </button>
          </div>
          <label className="md:col-span-2">
            <span className={labelClass}>Identificação da venda *</span>
            <input required maxLength={60} value={label} onChange={(e) => setLabel(e.target.value)}
              placeholder="Ex.: Mesa 5, João, Pedido do balcão" className={inputClass} />
          </label>
        </div>

        <div className="bg-card border border-border rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-foreground">Itens do cardápio</h2>
          {rows.map((row) => {
            const product = findProduct(row.productId);
            return (
              <div key={row.key} className="grid grid-cols-12 gap-3 items-end">
                <label className="col-span-12 md:col-span-6">
                  <span className={labelClass}>Item *</span>
                  <select required disabled={isLoading} value={row.productId} className={inputClass}
                    onChange={(e) => updateRow(row.key, {
                      productId: e.target.value,
                      unitPrice: findProduct(e.target.value)?.salePrice.toFixed(2) ?? "",
                    })}>
                    <option value="">{isLoading ? "Carregando..." : "Selecione..."}</option>
                    {products?.map((p) => (
                      <option key={p.id} value={p.id}
                        disabled={p.id !== row.productId && (p.available === 0 || rows.some((r) => r.productId === p.id))}>
                        {p.name}{p.available === null ? "" : p.available === 0 ? " — sem ingredientes" : ` — ${p.available} disponíveis`}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="col-span-4 md:col-span-2">
                  <span className={labelClass}>Qtd. *</span>
                  <input type="number" required min="1" step="1" max={product?.available ?? undefined} value={row.quantity} className={inputClass}
                    onChange={(e) => updateRow(row.key, { quantity: e.target.value })} />
                </label>
                <label className="col-span-6 md:col-span-3">
                  <span className={labelClass}>Preço unit. (R$) *</span>
                  <input type="number" required min="0" step="0.01" value={row.unitPrice} className={inputClass}
                    onChange={(e) => updateRow(row.key, { unitPrice: e.target.value })} />
                </label>
                <div className="col-span-2 md:col-span-1 flex justify-end">
                  <button type="button" aria-label="Remover item" disabled={rows.length === 1}
                    onClick={() => setRows((all) => all.filter((r) => r.key !== row.key))}
                    className="p-2.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 disabled:opacity-30 disabled:pointer-events-none">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
          <button type="button"
            onClick={() => setRows((all) => [...all, { key: nextKey.current++, productId: "", quantity: "1", unitPrice: "" }])}
            className="flex items-center gap-1.5 text-xs font-medium text-primary hover:underline">
            <Plus className="w-3.5 h-3.5" /> Adicionar item
          </button>
        </div>


        <div className="bg-card border border-border rounded-xl p-5 grid gap-4 md:grid-cols-2">
          <label className="md:col-span-2 flex items-start gap-2 cursor-pointer">
            <input type="checkbox" checked={openSale} onChange={(e) => setOpenSale(e.target.checked)} className="mt-1" />
            <span className="text-sm text-foreground">
              Deixar em aberto (receber depois)
              <span className="block text-xs text-muted-foreground">
                O estoque já é baixado, mas a venda só entra no faturamento quando você receber o pagamento.
              </span>
            </span>
          </label>
          {!openSale && (
            <label className="md:col-span-2">
              <span className={labelClass}>Forma de pagamento *</span>
              <select required value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className={inputClass}>
                <option value="">Selecione...</option>
                {PAYMENT_METHODS.map((value) => <option key={value} value={value}>{PAYMENT_METHOD_LABELS[value]}</option>)}
              </select>
            </label>
          )}
          <label>
            <span className={labelClass}>Desconto (R$)</span>
            <input type="number" min="0" step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="0,00" className={inputClass} />
          </label>
          <label>
            <span className={labelClass}>Frete (R$)</span>
            <input type="number" min="0" step="0.01" value={shippingCost} onChange={(e) => setShippingCost(e.target.value)} placeholder="0,00" className={inputClass} />
          </label>
          <div className="md:col-span-2 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 cursor-pointer text-sm text-foreground">
              <input type="checkbox" checked={tipEnabled} onChange={(e) => setTipEnabled(e.target.checked)} />
              Cobrar gorjeta
            </label>
            {tipEnabled && (
              <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <input type="number" min="0" max="100" step="0.5" value={tipPercent} aria-label="Percentual da gorjeta"
                  onChange={(e) => setTipPercent(e.target.value)}
                  className="w-20 px-2 py-1.5 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50" />
                % sobre o consumo = <strong className="text-foreground">{formatCurrency(tipValue)}</strong>
              </label>
            )}
          </div>
          <label className="md:col-span-2">
            <span className={labelClass}>Observações</span>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Opcional" className={inputClass} />
          </label>
        </div>

        <div className="bg-card border border-border rounded-xl p-5 space-y-2 text-sm">
          <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>{formatCurrency(subtotal)}</span></div>
          <div className="flex justify-between text-muted-foreground"><span>Desconto</span><span>- {formatCurrency(discountValue)}</span></div>
          <div className="flex justify-between text-muted-foreground"><span>Frete</span><span>+ {formatCurrency(shippingValue)}</span></div>
          <div className="flex justify-between pt-2 border-t border-border text-base font-bold text-foreground"><span>Total</span><span>{formatCurrency(total)}</span></div>
          {tipValue > 0 && (
            <>
              <div className="flex justify-between text-muted-foreground"><span>Gorjeta ({tipPercentValue}%)</span><span>+ {formatCurrency(tipValue)}</span></div>
              <div className="flex justify-between font-bold text-foreground"><span>Total a pagar</span><span>{formatCurrency(total + tipValue)}</span></div>
            </>
          )}
          <div className={`flex justify-between font-medium ${profit < 0 ? "text-red-600 dark:text-red-400" : "text-green-600 dark:text-green-400"}`}>
            <span>Lucro estimado</span><span>{formatCurrency(profit)}</span>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Link href="/sales" className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Cancelar</Link>
          <button type="submit" disabled={saving || isLoading}
            className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 disabled:opacity-60">
            {saving ? "Registrando..." : openSale ? "Abrir venda" : "Registrar venda"}
          </button>
        </div>
      </form>

      {/* Fora do <form> da venda: o modal tem o próprio form. */}
      {showCustomerModal && (
        <CustomerFormModal
          onClose={() => setShowCustomerModal(false)}
          onSaved={(customer) => setCustomerId(customer.id)}
        />
      )}
    </div>
  );
}
