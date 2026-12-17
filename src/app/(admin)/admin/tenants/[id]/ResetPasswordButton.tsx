"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { WhatsAppButton } from "@/components/admin/WhatsAppButton";

/** Senha fácil de ditar: sem 0/O, 1/l/I, e sempre com letras e números. */
function generatePassword() {
  const letters = "abcdefghijkmnpqrstuvwxyz";
  const digits = "23456789";
  const random = crypto.getRandomValues(new Uint32Array(12));
  return Array.from(random, (n, i) => {
    const set = i < 8 ? letters : digits;
    return set[n % set.length];
  }).join("");
}

interface Props {
  userId: string;
  email: string;
  phone: string | null;
}

export function ResetPasswordButton({ userId, email, phone }: Props) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);

  function start() {
    setPassword(generatePassword());
    setSaved(false);
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}/password`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        setSaved(true);
      } else {
        const data = await res.json().catch(() => null);
        toast.error(data?.error ?? "Não foi possível trocar a senha");
      }
    } catch {
      toast.error("Sem conexão. Tente de novo.");
    } finally {
      setLoading(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(password);
      toast.success("Senha copiada");
    } catch {
      toast.error("Não consegui copiar. Selecione a senha e copie à mão.");
    }
  }

  const button = "px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50";

  return (
    <>
      <button type="button" onClick={start} className={`${button} whitespace-nowrap`}>
        Redefinir senha
      </button>

      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
          <div role="dialog" aria-label="Redefinir senha" className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 text-left">
            <h3 className="text-lg font-bold text-slate-900">{saved ? "Senha trocada" : "Redefinir senha"}</h3>
            <p className="text-sm text-slate-500 mt-1 break-all">{email}</p>

            {saved ? (
              <>
                <p data-testid="new-password" className="mt-5 px-4 py-3 rounded-xl bg-slate-100 font-mono text-lg text-slate-900 text-center select-all break-all">
                  {password}
                </p>
                <p className="text-xs text-slate-500 mt-2">
                  Envie ao cliente agora. Depois de fechar, ela não aparece de novo.
                </p>
                <div className="flex flex-wrap justify-end gap-2 mt-6">
                  <button type="button" onClick={copy} className={button}>Copiar senha</button>
                  {phone && (
                    <WhatsAppButton
                      phone={phone}
                      label="Enviar pelo WhatsApp"
                      message={`Olá! Aqui é da LitoSaas. Sua senha foi redefinida.\n\nEntre em: ${window.location.origin}/login\nEmail: ${email}\nNova senha: ${password}`}
                    />
                  )}
                  <button type="button" onClick={() => { setOpen(false); setPassword(""); }} className={button}>Fechar</button>
                </div>
              </>
            ) : (
              <form onSubmit={save}>
                <label htmlFor={`pw-${userId}`} className="block text-sm font-semibold text-slate-700 mt-5 mb-1.5">Nova senha</label>
                <div className="flex gap-2">
                  <input
                    id={`pw-${userId}`}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="off"
                    required
                    className="flex-1 min-w-0 px-3 py-2 text-sm font-mono border border-slate-200 rounded-xl bg-white text-slate-900"
                  />
                  <button type="button" onClick={() => setPassword(generatePassword())} className={button}>Gerar outra</button>
                </div>
                <p className="text-xs text-slate-500 mt-2">Mínimo de 10 caracteres, com letras e números. A senha atual deixa de funcionar.</p>
                <div className="flex justify-end gap-2 mt-6">
                  <button type="button" onClick={() => setOpen(false)} className={button}>Cancelar</button>
                  <button disabled={loading} className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50">
                    {loading ? "Salvando..." : "Trocar senha"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
