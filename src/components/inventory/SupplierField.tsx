"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react";
import { SupplierFormModal, type SupplierData } from "./SupplierFormModal";

export async function fetchSuppliers(): Promise<SupplierData[]> {
  const res = await fetch("/api/suppliers");
  if (!res.ok) throw new Error("Erro ao buscar fornecedores");
  return (await res.json()).data;
}

/** Seleção de fornecedor, com atalhos para cadastrar um novo e editar o escolhido. */
export function SupplierField({ value, onChange, label = "Fornecedor" }: {
  value: string;
  onChange: (id: string) => void;
  label?: string;
}) {
  const queryClient = useQueryClient();
  const { data: suppliers } = useQuery({ queryKey: ["suppliers"], queryFn: fetchSuppliers, staleTime: 30_000 });
  const [modal, setModal] = useState<"new" | "edit" | null>(null);
  const selected = suppliers?.find((s) => s.id === value);

  return (
    <div>
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      <div className="flex gap-2 mt-1">
        <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}
          className="flex-1 min-w-0 px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50">
          <option value="">Sem fornecedor</option>
          {suppliers?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        {selected && (
          <button type="button" onClick={() => setModal("edit")} title="Editar fornecedor" aria-label="Editar fornecedor"
            className="px-3 rounded-lg border border-input hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
            <Pencil className="w-4 h-4" />
          </button>
        )}
        <button type="button" onClick={() => setModal("new")} title="Novo fornecedor" aria-label="Novo fornecedor"
          className="px-3 rounded-lg border border-input hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
          <Plus className="w-4 h-4" />
        </button>
      </div>
      {selected && (selected.phone || selected.address) && (
        <p className="text-xs text-muted-foreground mt-1">{[selected.phone, selected.address].filter(Boolean).join(" · ")}</p>
      )}
      {modal && (
        <SupplierFormModal
          supplier={modal === "edit" ? selected : null}
          onClose={() => setModal(null)}
          onSaved={(s) => {
            queryClient.invalidateQueries({ queryKey: ["suppliers"] });
            queryClient.invalidateQueries({ queryKey: ["products"] });
            if (modal === "new") onChange(s.id);
          }}
        />
      )}
    </div>
  );
}
