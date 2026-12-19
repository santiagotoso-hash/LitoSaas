"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Search, RefreshCw, Pencil, Trash2, AlertTriangle } from "lucide-react";
import { formatCurrency, formatDate, formatPercent } from "@/lib/utils";
import type { ProductWithCategory } from "@/types";
import { StockTabs } from "@/components/inventory/StockTabs";
import { ProductFormModal } from "@/components/products/ProductFormModal";

async function fetchProducts(params: Record<string, string>): Promise<{ data: ProductWithCategory[]; meta: { total: number } }> {
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`/api/products?${query}`);
  if (!res.ok) throw new Error("Erro ao buscar produtos");
  return res.json();
}

async function deleteProduct(id: string) {
  const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? "Erro ao excluir produto");
  }
}

export default function ProductsPage() {
  const [search, setSearch] = useState("");
  const [lowStock, setLowStock] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editProduct, setEditProduct] = useState<ProductWithCategory | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["products", search, lowStock],
    queryFn: () => fetchProducts({
      kind: "stock",
      limit: "200",
      ...(search ? { search } : {}),
      ...(lowStock ? { lowStock: "true" } : {}),
    }),
    staleTime: 30_000,
  });

  const deleteMutation = useMutation({
    mutationFn: deleteProduct,
    onSuccess: () => {
      toast.success("Produto excluído");
      queryClient.invalidateQueries({ queryKey: ["products"] });
      setDeleteConfirm(null);
    },
    onError: () => toast.error("Erro ao excluir produto"),
  });

  const products = data?.data ?? [];

  return (
    <div className="space-y-6">
      <StockTabs />
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Produtos</h1>
          <p className="text-sm text-muted-foreground mt-1">{data?.meta?.total ?? 0} produto(s) cadastrado(s)</p>
        </div>
        <button onClick={() => { setEditProduct(null); setShowModal(true); }}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white border-2 border-indigo-800 shadow-sm rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors">
          <Plus className="w-4 h-4" /> Novo Produto
        </button>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome..." className="w-full pl-9 pr-3 py-2 text-sm border border-input bg-background rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50" />
        </div>
        <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
          <input type="checkbox" checked={lowStock} onChange={(e) => setLowStock(e.target.checked)} className="rounded" />
          Apenas estoque baixo
        </label>
        <button onClick={() => refetch()} className="p-2 rounded-lg border border-border hover:bg-muted transition-colors">
          <RefreshCw className="w-4 h-4 text-muted-foreground" />
        </button>
      </div>

      {/* Tabela */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40">
                {["Nome", "Estoque", "Custo", "Preço", "Margem", "Status", "Ações"].map((h) => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 8 }).map((_, j) => (
                      <td key={j} className="px-4 py-3"><div className="h-4 bg-muted animate-pulse rounded" /></td>
                    ))}
                  </tr>
                ))
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">
                    {lowStock ? "Nenhum produto com estoque baixo 🎉" : "Nenhum produto cadastrado"}
                  </td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <div>
                        <p className="font-medium text-foreground">{p.name}</p>
                        {p.category && <p className="text-xs text-muted-foreground">{p.category.name}</p>}
                        {p.trackStock && (p.supplier || p.lastPurchase) && (
                          <p className="text-xs text-muted-foreground">
                            {p.supplier?.name}
                            {p.supplier && p.lastPurchase ? " · " : ""}
                            {p.lastPurchase && `últ. compra ${formatDate(p.lastPurchase.date)}`}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {!p.trackStock ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
                          Preparado na hora{p.recipe && p.recipe.length > 0 ? ` · ficha (${p.recipe.length})` : ""}
                        </span>
                      ) : (
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                        p.stockQuantity === 0 ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                          : p.stockQuantity <= p.minStockLevel ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                          : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"}`}>
                        {p.stockQuantity === 0 && <AlertTriangle className="w-3 h-3" />}
                        {p.stockQuantity} {p.unit}
                      </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-foreground">{formatCurrency(p.costPrice)}</td>
                    <td className="px-4 py-3 text-foreground font-medium">{formatCurrency(p.salePrice)}</td>
                    <td className="px-4 py-3 text-green-600 dark:text-green-400 font-medium">{formatPercent(p.profitMargin)}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${p.status === "ACTIVE" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                        {p.status === "ACTIVE" ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => { setEditProduct(p); setShowModal(true); }}
                          className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => setDeleteConfirm(p.id)}
                          className="p-1.5 rounded-lg hover:bg-red-100 text-muted-foreground hover:text-red-600 transition-colors">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de produto */}
      {showModal && (
        <ProductFormModal
          product={editProduct}
          mode="stock"
          onClose={() => { setShowModal(false); setEditProduct(null); }}
          onSave={() => queryClient.invalidateQueries({ queryKey: ["products"] })}
        />
      )}

      {/* Confirm delete */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <h3 className="font-semibold text-foreground mb-2">Confirmar exclusão</h3>
            <p className="text-sm text-muted-foreground mb-4">Tem certeza que deseja excluir este produto? Esta ação não pode ser desfeita.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteConfirm(null)} className="flex-1 py-2 text-sm border border-border rounded-lg hover:bg-muted">Cancelar</button>
              <button onClick={() => deleteMutation.mutate(deleteConfirm)}
                className="flex-1 py-2 text-sm bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
                disabled={deleteMutation.isPending}>
                {deleteMutation.isPending ? "Excluindo..." : "Excluir"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
