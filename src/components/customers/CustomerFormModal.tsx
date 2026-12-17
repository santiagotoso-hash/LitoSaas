"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export type Customer = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  field1: string | null;
  field2: string | null;
  field3: string | null;
};

const DEFAULT_LABELS = ["Campo 1", "Campo 2", "Campo 3"];
export const FIELD_KEYS = ["field1", "field2", "field3"] as const;

export async function fetchCustomers(search = "") {
  const res = await fetch(`/api/customers${search ? `?search=${encodeURIComponent(search)}` : ""}`);
  if (!res.ok) throw new Error("Erro ao buscar clientes");
  return (await res.json()) as { data: Customer[]; meta: { labels: string[] } };
}

const inputClass =
  "w-full mt-1 px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50";
const labelClass = "text-xs font-medium text-muted-foreground";

export function CustomerFormModal({ customer, onClose, onSaved }: {
  customer?: Customer | null;
  onClose: () => void;
  onSaved?: (customer: Customer) => void;
}) {
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: customer?.name ?? "",
    phone: customer?.phone ?? "",
    email: customer?.email ?? "",
    field1: customer?.field1 ?? "",
    field2: customer?.field2 ?? "",
    field3: customer?.field3 ?? "",
  });

  const { data } = useQuery({ queryKey: ["customers", ""], queryFn: () => fetchCustomers() });
  const labels = data?.meta.labels ?? DEFAULT_LABELS;

  const fields = [
    { key: "name", label: "Nome *", type: "text" },
    { key: "phone", label: "Telefone", type: "tel" },
    { key: "email", label: "Email", type: "email" },
    ...FIELD_KEYS.map((key, i) => ({ key, label: labels[i] ?? DEFAULT_LABELS[i], type: "text" })),
  ] as const;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(customer ? `/api/customers/${customer.id}` : "/api/customers", {
        method: customer ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await res.json();
      if (!result.success) throw new Error(result.error);
      // Espera a lista recarregar: quem abriu o modal pode querer selecionar o novo cliente.
      await queryClient.invalidateQueries({ queryKey: ["customers"] });
      toast.success(customer ? "Cliente atualizado!" : "Cliente cadastrado!");
      onSaved?.(result.data);
      onClose();
    } catch (err) {
      toast.error((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-modal="true" className="bg-card border border-border rounded-2xl max-w-md w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <h2 className="text-lg font-semibold text-foreground mb-4">{customer ? "Editar cliente" : "Novo cliente"}</h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          {fields.map(({ key, label, type }) => (
            <label key={key} className="block">
              <span className={labelClass}>{label}</span>
              <input type={type} required={key === "name"} autoFocus={key === "name"} maxLength={255}
                value={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                className={inputClass} />
            </label>
          ))}
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2 text-sm border border-border rounded-lg hover:bg-muted">Cancelar</button>
            <button type="submit" disabled={loading} className="flex-1 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-60">
              {loading ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
