"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { StockTabs } from "@/components/inventory/StockTabs";
import { SupplierFormModal, type SupplierData } from "@/components/inventory/SupplierFormModal";
import { fetchSuppliers } from "@/components/inventory/SupplierField";

export default function SuppliersPage() {
  const queryClient = useQueryClient();
  const { data: suppliers, isLoading } = useQuery({ queryKey: ["suppliers"], queryFn: fetchSuppliers, staleTime: 30_000 });
  const [editing, setEditing] = useState<SupplierData | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["suppliers"] });
    queryClient.invalidateQueries({ queryKey: ["products"] });
  };

  async function remove(id: string) {
    const res = await fetch(`/api/suppliers/${id}`, { method: "DELETE" });
    const body = await res.json().catch(() => null);
    if (!res.ok) return void toast.error(body?.error ?? "Erro ao excluir fornecedor");
    toast.success("Fornecedor excluído");
    setConfirmId(null);
    refresh();
  }

  const list = suppliers ?? [];

  return (
    <div className="space-y-6">
      <StockTabs />
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Fornecedores</h1>
          <p className="text-sm text-muted-foreground mt-1">Quem abastece o seu estoque</p>
        </div>
        <button onClick={() => { setEditing(null); setShowModal(true); }}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white border-2 border-indigo-800 shadow-sm rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors">
          <Plus className="w-4 h-4" /> Novo Fornecedor
        </button>
      </div>

      <div className="bg-card border border-border rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              {["Nome", "Telefone", "Endereço", "Produtos", ""].map((h) => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">Carregando...</td></tr>
            ) : list.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">Nenhum fornecedor cadastrado</td></tr>
            ) : (
              list.map((s) => (
                <tr key={s.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 font-medium text-foreground">{s.name}</td>
                  <td className="px-4 py-3 text-foreground">{s.phone ?? "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{s.address ?? "—"}</td>
                  <td className="px-4 py-3 text-foreground">{s.productCount ?? 0}</td>
                  <td className="px-4 py-3">
                    {confirmId === s.id ? (
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-muted-foreground">Excluir?</span>
                        <button onClick={() => remove(s.id)} className="px-2 py-1 rounded bg-red-600 text-white hover:bg-red-700">Sim</button>
                        <button onClick={() => setConfirmId(null)} className="px-2 py-1 rounded border border-border hover:bg-muted">Não</button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <button onClick={() => { setEditing(s); setShowModal(true); }} aria-label="Editar"
                          className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => setConfirmId(s.id)} aria-label="Excluir"
                          className="p-1.5 rounded-lg hover:bg-red-100 text-muted-foreground hover:text-red-600 transition-colors">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showModal && <SupplierFormModal supplier={editing} onClose={() => setShowModal(false)} onSaved={refresh} />}
    </div>
  );
}
