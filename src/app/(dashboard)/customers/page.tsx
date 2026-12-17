"use client";

import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Search, Pencil, Trash2, Settings2 } from "lucide-react";
import {
  CustomerFormModal,
  FIELD_KEYS,
  fetchCustomers,
  type Customer,
} from "@/components/customers/CustomerFormModal";

function FieldLabelsModal({ initial, onClose }: { initial: string[]; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [labels, setLabels] = useState(initial);

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/customer-fields", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ labels }),
      });
      const result = await res.json();
      if (!result.success) throw new Error(result.error);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      toast.success("Campos atualizados!");
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-modal="true" className="bg-card border border-border rounded-2xl max-w-md w-full p-6 shadow-2xl">
        <h2 className="text-lg font-semibold text-foreground">Editar campos</h2>
        <p className="text-xs text-muted-foreground mt-1 mb-4">
          Dê o nome que quiser aos 3 campos extras. Ex.: CPF, Endereço, Instagram.
        </p>
        <form onSubmit={(e) => { e.preventDefault(); mutation.mutate(); }} className="space-y-3">
          {labels.map((label, i) => (
            <label key={i} className="block">
              <span className="text-xs font-medium text-muted-foreground">Nome do campo {i + 1}</span>
              <input required maxLength={40} value={label}
                onChange={(e) => setLabels((all) => all.map((l, j) => (j === i ? e.target.value : l)))}
                className="w-full mt-1 px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50" />
            </label>
          ))}
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2 text-sm border border-border rounded-lg hover:bg-muted">Cancelar</button>
            <button type="submit" disabled={mutation.isPending} className="flex-1 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-60">
              {mutation.isPending ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function CustomersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Customer | "new" | null>(null);
  const [deleting, setDeleting] = useState<Customer | null>(null);
  const [showLabels, setShowLabels] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["customers", search],
    queryFn: () => fetchCustomers(search),
    placeholderData: keepPreviousData,
  });
  const customers = data?.data ?? [];
  const labels = data?.meta.labels ?? [];

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/customers/${id}`, { method: "DELETE" });
      const result = await res.json();
      if (!result.success) throw new Error(result.error);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      toast.success("Cliente excluído");
      setDeleting(null);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const headers = ["Nome", "Telefone", "Email", ...labels, "Ações"];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Clientes</h1>
          <p className="text-sm text-muted-foreground mt-1">{customers.length} cliente(s)</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowLabels(true)} disabled={labels.length === 0}
            className="flex items-center gap-2 px-4 py-2 border border-border rounded-lg text-sm hover:bg-muted transition-colors disabled:opacity-60">
            <Settings2 className="w-4 h-4" /> Editar campos
          </button>
          <button onClick={() => setEditing("new")}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white border-2 border-indigo-800 shadow-sm rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors">
            <Plus className="w-4 h-4" /> Novo cliente
          </button>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar cliente..."
          className="w-full pl-9 pr-3 py-2 text-sm border border-input bg-background rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50" />
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40">
                {headers.map((h, i) => (
                  <th key={i} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">Carregando...</td></tr>
              ) : customers.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                  {search ? "Nenhum cliente encontrado" : "Nenhum cliente cadastrado"}
                </td></tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3 font-medium text-foreground">{c.name}</td>
                    <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{c.phone ?? "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground">{c.email ?? "—"}</td>
                    {FIELD_KEYS.map((key) => (
                      <td key={key} className="px-4 py-3 text-muted-foreground">{c[key] ?? "—"}</td>
                    ))}
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => setEditing(c)} aria-label={`Editar ${c.name}`}
                          className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => setDeleting(c)} aria-label={`Excluir ${c.name}`}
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

      {editing && (
        <CustomerFormModal customer={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      )}
      {showLabels && <FieldLabelsModal initial={labels} onClose={() => setShowLabels(false)} />}
      {deleting && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div role="dialog" aria-modal="true" className="bg-card border border-border rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <h3 className="font-semibold text-foreground mb-2">Excluir {deleting.name}?</h3>
            <p className="text-sm text-muted-foreground mb-4">As vendas já feitas para este cliente continuam registradas, com o nome dele.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleting(null)} className="flex-1 py-2 text-sm border border-border rounded-lg hover:bg-muted">Cancelar</button>
              <button onClick={() => deleteMutation.mutate(deleting.id)} disabled={deleteMutation.isPending}
                className="flex-1 py-2 text-sm bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors disabled:opacity-60">
                {deleteMutation.isPending ? "Excluindo..." : "Excluir"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
