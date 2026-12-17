export const CONTACT_EMAIL = "santiagotoso@gmail.com";

export const WHATSAPP_NUMBER = "5571999991778";
export const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
  "Olá! Vim pelo site do LitoSaas e gostaria de saber mais."
)}`;

export function generatePurchaseLink(planName: string, userEmail?: string | null) {
  const subject = encodeURIComponent(`Quero comprar o LitoSaas — plano ${planName}`);
  const body = encodeURIComponent(
    `Olá! Tenho interesse no plano ${planName} do LitoSaas.\n\n` +
      `Email da conta: ${userEmail || "Não informado"}\n\n` +
      "Pode me ajudar com a ativação?"
  );
  return `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
}
