import { WHATSAPP_URL } from "@/lib/contact";
import type { Access } from "@/lib/plans/access";

export function TrialBanner({ access }: { access: Access }) {
  if (access.phase === "active") return null;

  const { phase, daysLeft } = access;
  let tone = "bg-indigo-50 text-indigo-900 border-indigo-200";
  let text = `Você está no teste grátis. Faltam ${daysLeft} dias.`;
  if (phase === "expired") {
    tone = "bg-red-50 text-red-900 border-red-200";
    text = "Seu período de teste terminou. Seus dados estão guardados, mas para registrar vendas e produtos novos é preciso assinar.";
  } else if (daysLeft <= 7) {
    tone = daysLeft <= 3 ? "bg-orange-50 text-orange-900 border-orange-300" : "bg-amber-50 text-amber-900 border-amber-200";
    text = daysLeft <= 1
      ? "Último dia do seu teste grátis. Assine para continuar registrando vendas sem parar."
      : `Seu teste grátis termina em ${daysLeft} dias. Assine para continuar registrando vendas sem parar.`;
  }

  return (
    <div role="status" data-testid="trial-banner" className={`flex flex-wrap items-center justify-between gap-2 px-6 py-2.5 border-b text-sm ${tone}`}>
      <span className="font-medium">{text}</span>
      <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="shrink-0 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700">
        {phase === "expired" || daysLeft <= 7 ? "Assinar pelo WhatsApp" : "Falar no WhatsApp"}
      </a>
    </div>
  );
}
