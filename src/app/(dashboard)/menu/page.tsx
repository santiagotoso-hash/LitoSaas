"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Search, Pencil, Trash2, ImageIcon, Download } from "lucide-react";
import { formatCurrency, formatPercent } from "@/lib/utils";
import type { ProductWithCategory } from "@/types";
import { ProductFormModal } from "@/components/products/ProductFormModal";

async function fetchMenu(search: string): Promise<{ data: ProductWithCategory[]; meta: { total: number } }> {
  const params = new URLSearchParams({ kind: "menu", limit: "500", ...(search ? { search } : {}) });
  const res = await fetch(`/api/products?${params}`);
  if (!res.ok) throw new Error("Erro ao buscar o cardápio");
  return res.json();
}

/** Cardápio: os itens que a loja vende. A ficha técnica de cada item baixa a matéria-prima do estoque. */
export default function MenuPage() {
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState<ProductWithCategory | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({ queryKey: ["products", "menu", search], queryFn: () => fetchMenu(search), staleTime: 30_000 });
  const items = data?.data ?? [];

  const refresh = () => {
    for (const key of ["products", "products-for-sale", "ingredient-options"]) queryClient.invalidateQueries({ queryKey: [key] });
  };

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "Erro ao excluir item");
    },
    onSuccess: () => { toast.success("Item excluído"); setConfirmId(null); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });

  async function importFromStock() {
    if (!window.confirm("Criar itens do cardápio a partir dos produtos do estoque que têm preço de venda? Cada item terá como ficha técnica 1 unidade do produto (bom para bebidas e produtos revendidos).")) return;
    const res = await fetch("/api/menu/import", { method: "POST" });
    const body = await res.json();
    if (!body.success) return void toast.error(body.error ?? "Erro ao importar");
    toast.success(`${body.data.created} item(ns) criado(s)${body.data.skipped ? `, ${body.data.skipped} já existiam` : ""}`);
    refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Cardápio</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {data?.meta?.total ?? 0} item(ns). Só os itens do cardápio podem ser vendidos; a ficha técnica desconta os ingredientes do estoque.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={importFromStock}
            className="flex items-center gap-2 px-3 py-2 text-sm border border-border rounded-lg hover:bg-muted transition-colors">
            <Download className="w-4 h-4" /> Importar do estoque
          </button>
          <button onClick={() => { setEditItem(null); setShowModal(true); }}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white border-2 border-indigo-800 shadow-sm rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors">
            <Plus className="w-4 h-4" /> Novo Item
          </button>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar item..."
          className="w-full pl-9 pr-3 py-2 text-sm border border-input bg-background rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50" />
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando...</p>
      ) : items.length === 0 ? (
        <div className="bg-card border border-dashed border-border rounded-xl p-10 text-center text-sm text-muted-foreground">
          Nenhum item no cardápio. Cadastre os produtos em <strong>Estoque</strong>, crie os itens aqui e monte a ficha técnica de cada um.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {items.map((item) => (
            <div key={item.id} className="bg-card border border-border rounded-xl overflow-hidden flex flex-col">
              <div className="h-36 bg-muted/40 flex items-center justify-center">
                {item.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" loading="lazy" />
                ) : (
                  <ImageIcon className="w-8 h-8 text-muted-foreground/40" />
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-foreground leading-tight">{item.name}</h3>
                  <span className="font-bold text-foreground whitespace-nowrap">{formatCurrency(item.salePrice)}</span>
                </div>
                {item.description && <p className="text-xs text-muted-foreground line-clamp-2">{item.description}</p>}
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <span className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground">Custo {formatCurrency(item.costPrice)}</span>
                  <span className="px-2 py-0.5 rounded-full bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">Margem {formatPercent(item.profitMargin)}</span>
                  {item.recipe && item.recipe.length > 0 ? (
                    <span className={`px-2 py-0.5 rounded-full ${item.available === 0 ? "bg-red-100 text-red-700" : "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300"}`}>
                      {item.available === 0 ? "Sem ingredientes" : `${item.available} disponíveis`} · ficha ({item.recipe.length})
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">Sem ficha técnica</span>
                  )}
                </div>
                <div className="mt-auto pt-2 flex justify-end gap-2">
                  {confirmId === item.id ? (
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-muted-foreground">Excluir?</span>
                      <button onClick={() => remove.mutate(item.id)} className="px-2 py-1 rounded bg-red-600 text-white hover:bg-red-700">Sim</button>
                      <button onClick={() => setConfirmId(null)} className="px-2 py-1 rounded border border-border hover:bg-muted">Não</button>
                    </div>
                  ) : (
                    <>
                      <button onClick={() => { setEditItem(item); setShowModal(true); }} aria-label={`Editar ${item.name}`}
                        className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => setConfirmId(item.id)} aria-label={`Excluir ${item.name}`}
                        className="p-1.5 rounded-lg hover:bg-red-100 text-muted-foreground hover:text-red-600 transition-colors">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <ProductFormModal
          product={editItem}
          mode="menu"
          onClose={() => { setShowModal(false); setEditItem(null); }}
          onSave={refresh}
        />
      )}
    </div>
  );
}
