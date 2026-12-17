/**
 * Normaliza um WhatsApp para o formato do wa.me (só dígitos, com código do país).
 * Sem "+", assume Brasil: DDD + número. Devolve null se não parecer um telefone.
 */
export function normalizePhone(input: string): string | null {
  const trimmed = input.trim();
  if (!/^\+?[\d\s().-]+$/.test(trimmed)) return null;
  const digits = trimmed.replace(/\D/g, "");

  if (trimmed.startsWith("+") && !digits.startsWith("55")) {
    return digits.length >= 8 && digits.length <= 15 ? digits : null;
  }
  let national = digits;
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) national = digits.slice(2);
  else if (trimmed.startsWith("+")) return null;
  else if (digits.startsWith("0")) national = digits.slice(1);

  // DDD (dois dígitos, sem zero) + fixo de 8 ou celular de 9 começando em 9
  return /^[1-9]{2}(9\d{8}|[2-8]\d{7})$/.test(national) ? `55${national}` : null;
}

export function formatPhone(phone: string): string {
  const br = phone.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return br ? `(${br[1]}) ${br[2]}-${br[3]}` : `+${phone}`;
}

export function whatsappLink(phone: string, message: string): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
