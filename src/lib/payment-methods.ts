export const PAYMENT_METHODS = ["DINHEIRO", "PIX", "CREDITO", "DEBITO"] as const;

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  DINHEIRO: "Dinheiro",
  PIX: "Pix",
  CREDITO: "Cartão de crédito",
  DEBITO: "Cartão de débito",
};

/** Vendas anteriores à existência do campo não têm forma de pagamento. */
export function paymentMethodLabel(value: string | null | undefined): string {
  return value ? (PAYMENT_METHOD_LABELS[value] ?? value) : "Não informado";
}
