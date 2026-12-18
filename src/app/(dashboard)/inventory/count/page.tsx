"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, Printer } from "lucide-react";
import * as XLSX from "xlsx";
import { StockTabs } from "@/components/inventory/StockTabs";

type CountProduct = { id: string; name: string; unit: string; stockQuantity: number; trackStock: boolean; status: string };

async function fetchCountProducts(): Promise<CountProduct[]> {
  const res = await fetch("/api/products?limit=1000");
  if (!res.ok) throw new Error("Erro ao buscar produtos");
  const list = ((await res.json()).data as CountProduct[]).filter((p) => p.trackStock && p.status === "ACTIVE");
  return list.sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }));
}

/** Controle de estoque: planilha de contagem em ordem alfabética; o que for preenchido atualiza o estoque. */
export default function StockCountPage() {
  const queryClient = useQueryClient();
  const { data: products, isLoading } = useQuery({ queryKey: ["count-products"], queryFn: fetchCountProducts, staleTime: 0 });
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const list = useMemo(() => products ?? [], [products]);
  const filled = list.filter((p) => counts[p.id] !== undefined && counts[p.id] !== "");
  const invalid = filled.filter((p) => !/^\d+$/.test(counts[p.id]));
  const changes = filled.filter((p) => /^\d+$/.test(counts[p.id]) && Number(counts[p.id]) !== p.stockQuantity);

  function downloadSheet() {
    const rows = list.map((p) => ({ Produto: `${p.name} (${p.unit})`, Quantidade: "" }));
    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = [{ wch: 45 }, { wch: 18 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Contagem");
    XLSX.writeFile(wb, `controle-de-estoque-${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  async function apply() {
    if (invalid.length > 0) return void toast.error("Use apenas números inteiros nas quantidades");
    if (changes.length === 0) return void toast.message("Nenhuma quantidade diferente do estoque atual");
    if (!window.confirm(`Atualizar o estoque de ${changes.length} produto(s) com as quantidades informadas?`)) return;
    setSaving(true);
    try {
      const res = await fetch("/api/inventory/count", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: filled.map((p) => ({ productId: p.id, quantity: Number(counts[p.id]) })) }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      toast.success(`Estoque atualizado: ${data.data.changed.length} produto(s) ajustado(s)`);
      setCounts({});
      queryClient.invalidateQueries({ queryKey: ["count-products"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["products-list"] });
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="print:hidden"><StockTabs /></div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Controle de estoque</h1>
          <p className="text-sm text-muted-foreground mt-1 print:hidden">
            Escreva a quantidade contada de cada produto e atualize o estoque. Linhas em branco não são alteradas.
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <button onClick={() => window.print()} disabled={list.length === 0}
            className="flex items-center gap-2 px-3 py-2 text-sm border border-border rounded-lg hover:bg-muted transition-colors disabled:opacity-50">
            <Printer className="w-4 h-4" /> Imprimir
          </button>
          <button onClick={downloadSheet} disabled={list.length === 0}
            className="flex items-center gap-2 px-3 py-2 text-sm border border-border rounded-lg hover:bg-muted transition-colors disabled:opacity-50">
            <Download className="w-4 h-4" /> Planilha Excel
          </button>
          <button onClick={apply} disabled={saving || filled.length === 0}
            className="px-4 py-2 text-sm font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50">
            {saving ? "Atualizando..." : `Atualizar estoque${changes.length > 0 ? ` (${changes.length})` : ""}`}
          </button>
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Produto</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide w-56">Quantidade</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <tr><td colSpan={2} className="px-4 py-8 text-center text-muted-foreground">Carregando...</td></tr>
            ) : list.length === 0 ? (
              <tr><td colSpan={2} className="px-4 py-10 text-center text-muted-foreground">Nenhum produto com controle de estoque</td></tr>
            ) : (
              list.map((p) => {
                const value = counts[p.id] ?? "";
                const bad = value !== "" && !/^\d+$/.test(value);
                const diff = value !== "" && !bad ? Number(value) - p.stockQuantity : null;
                return (
                  <tr key={p.id} className="hover:bg-muted/30">
                    <td className="px-4 py-2 text-foreground">
                      {p.name} <span className="text-xs text-muted-foreground">({p.unit})</span>
                    </td>
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-2">
                        <input inputMode="numeric" value={value} placeholder={`atual: ${p.stockQuantity}`} aria-label={`Quantidade de ${p.name}`}
                          onChange={(e) => setCounts((c) => ({ ...c, [p.id]: e.target.value.trim() }))}
                          className={`w-28 px-2 py-1.5 text-sm rounded-lg border bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 print:border-0 print:border-b print:rounded-none ${bad ? "border-red-500" : "border-input"}`} />
                        {diff !== null && diff !== 0 && (
                          <span className={`text-xs font-medium print:hidden ${diff > 0 ? "text-green-600" : "text-red-600"}`}>{diff > 0 ? `+${diff}` : diff}</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
