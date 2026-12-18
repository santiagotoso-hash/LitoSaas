import { appUrl } from "@/lib/email";
import { CONTACT_EMAIL, WHATSAPP_URL } from "@/lib/contact";
import { TRIAL_DAYS } from "@/lib/plans/access";
import type { TrialReminderBucket } from "@/lib/emails/trial-reminder";

export interface Mail {
  subject: string;
  text: string;
  html: string;
}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function layout(paragraphs: string[], button?: { label: string; href: string }): { text: string; html: string } {
  const text =
    paragraphs.join("\n\n") +
    (button ? `\n\n${button.label}: ${button.href}` : "") +
    `\n\nDúvidas? Responda pelo WhatsApp (${WHATSAPP_URL}) ou escreva para ${CONTACT_EMAIL}.\n— Equipe LitoSaas`;
  const html =
    `<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;color:#1e293b;line-height:1.55">` +
    paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("") +
    (button
      ? `<p><a href="${button.href}" style="display:inline-block;padding:12px 22px;background:#6d28d9;color:#fff;border-radius:8px;text-decoration:none;font-weight:bold">${escapeHtml(button.label)}</a></p>`
      : "") +
    `<p style="color:#64748b;font-size:13px">Dúvidas? <a href="${WHATSAPP_URL}">Fale com a gente pelo WhatsApp</a> ou escreva para ${CONTACT_EMAIL}.<br>— Equipe LitoSaas</p></div>`;
  return { text, html };
}

export function welcomeEmail(name: string): Mail {
  const first = name.trim().split(/\s+/)[0] || "";
  return {
    subject: "Bem-vindo ao LitoSaas! Seu teste de 30 dias começou",
    ...layout(
      [
        `Olá${first ? `, ${first}` : ""}! Sua conta no LitoSaas está pronta.`,
        `Você tem ${TRIAL_DAYS} dias grátis para testar, sem cartão. Para começar, cadastre seus produtos e registre a primeira venda.`,
      ],
      { label: "Entrar no LitoSaas", href: `${appUrl()}/login` }
    ),
  };
}

export function trialReminderEmail(name: string, bucket: TrialReminderBucket, daysLeft: number): Mail {
  const first = name.trim().split(/\s+/)[0] || "";
  const hi = `Olá${first ? `, ${first}` : ""}!`;
  const plansButton = { label: "Ver planos e preços", href: `${appUrl()}/pricing` };

  if (bucket === "expired") {
    return {
      subject: "Seu teste do LitoSaas terminou",
      ...layout(
        [
          hi,
          "Seu período de teste terminou. Seus dados estão guardados e você continua vendo tudo, mas não dá para cadastrar novos produtos nem vendas até ativar um plano.",
          "Para continuar, fale com a gente e ativamos seu plano.",
        ],
        plansButton
      ),
    };
  }
  const when = daysLeft <= 1 ? "termina amanhã" : `termina em ${daysLeft} dias`;
  return {
    subject: daysLeft <= 1 ? "Seu teste do LitoSaas termina amanhã" : `Seu teste do LitoSaas termina em ${daysLeft} dias`,
    ...layout(
      [
        hi,
        `Seu teste grátis do LitoSaas ${when}.`,
        "Para não interromper as vendas, escolha um plano antes do fim do teste. Seus dados continuam todos aqui.",
      ],
      plansButton
    ),
  };
}
