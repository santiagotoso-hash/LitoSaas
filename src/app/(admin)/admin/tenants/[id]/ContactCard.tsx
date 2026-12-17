"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import { formatPhone } from "@/lib/phone";
import { WhatsAppButton } from "@/components/admin/WhatsAppButton";

interface Props {
  tenantId: string;
  phone: string | null;
  message: string;
  label: string;
}

export function ContactCard({ tenantId, phone, message, label }: Props) {
  const router = useRouter();
  const initial = phone ? formatPhone(phone) : "";
  const [value, setValue] = useState(initial);
  const [loading, setLoading] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/tenants/${tenantId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: value }),
      });
      if (res.ok) {
        toast.success("WhatsApp salvo");
        router.refresh();
      } else {
        const data = await res.json().catch(() => null);
        toast.error(data?.error ?? "Não foi possível salvar");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white p-6 rounded-[2rem] shadow-2xl shadow-slate-200/40 border border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
      <form onSubmit={save} className="flex flex-wrap items-center gap-2">
        <label htmlFor="tenant-phone" className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-2">WhatsApp</label>
        <input
          id="tenant-phone"
          type="tel"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Não informado"
          className="px-3 py-1.5 text-sm border border-slate-200 rounded-md bg-white text-slate-900 w-52"
        />
        <button disabled={loading || !value || value === initial} className="text-sm font-semibold border rounded-md px-3 py-1.5 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50">
          Salvar
        </button>
      </form>
      {phone && <WhatsAppButton phone={phone} label={label} message={message} />}
    </div>
  );
}
