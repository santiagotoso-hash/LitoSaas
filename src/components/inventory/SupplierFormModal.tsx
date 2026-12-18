"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";

export interface SupplierData {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  productCount?: number;
}

const inputCls = "w-full mt-1 px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50";

/** Cadastro/edição de fornecedor (nome, telefone e endereço). */
export function SupplierFormModal({ supplier, onClose, onSaved }: {
  supplier?: SupplierData | null;
  onClose: () => void;
  onSaved: (supplier: SupplierData) => void;
}) {
  const [form, setForm] = useState({ name: supplier?.name ?? "", phone: supplier?.phone ?? "", address: supplier?.address ?? "" });
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    // O modal pode estar dentro de outro <form>: não deixa o submit subir.
    e.preventDefault();
    e.stopPropagation();
    setLoading(true);
    try {
      const res = await fetch(supplier ? `/api/suppliers/${supplier.id}` : "/api/suppliers", {
        method: supplier ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      toast.success(supplier ? "Fornecedor atualizado!" : "Fornecedor cadastrado!");
      onSaved(data.data as SupplierData);
      onClose();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  // Portal: o modal costuma abrir dentro de um <form>, e <form> não pode ser aninhado.
  return createPortal(
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[80] p-4" role="dialog" aria-modal="true">
      <div className="bg-card border border-border rounded-2xl max-w-md w-full p-6 shadow-2xl">
        <h2 className="text-lg font-semibold text-foreground mb-4">{supplier ? "Editar fornecedor" : "Novo fornecedor"}</h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground">Nome *</label>
            <input required autoFocus value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className={inputCls} />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Telefone</label>
            <input type="tel" value={form.phone} placeholder="(71) 99999-9999" onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} className={inputCls} />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Endereço</label>
            <input value={form.address} onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))} className={inputCls} />
          </div>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2 text-sm border border-border rounded-lg hover:bg-muted transition-colors">Cancelar</button>
            <button type="submit" disabled={loading} className="flex-1 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-60">
              {loading ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
