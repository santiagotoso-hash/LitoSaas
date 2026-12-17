export const CONTACT_EMAIL = "santiagotoso@gmail.com";

export function generatePurchaseLink(planName: string, userEmail?: string | null) {
  const subject = encodeURIComponent(`Quero comprar o LitoSaas — plano ${planName}`);
  const body = encodeURIComponent(
    `Olá! Tenho interesse no plano ${planName} do LitoSaas.\n\n` +
      `Email da conta: ${userEmail || "Não informado"}\n\n` +
      "Pode me ajudar com a ativação?"
  );
  return `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
}
