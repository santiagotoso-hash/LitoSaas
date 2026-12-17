import { describe, expect, it } from "vitest";
import { formatPhone, normalizePhone, whatsappLink } from "../phone";

describe("normalizePhone", () => {
  it.each([
    ["71999991234", "5571999991234"],
    ["(71) 99999-1234", "5571999991234"],
    ["071 99999 1234", "5571999991234"],
    ["+55 71 99999-1234", "5571999991234"],
    ["5571999991234", "5571999991234"],
    ["(11) 3333-4444", "551133334444"],
    ["(55) 99999-1234", "5555999991234"],
    ["+598 99 123 456", "59899123456"],
  ])("%s -> %s", (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });
  it.each(["", "123", "99999-1234", "meu zap", "71 9999x1234", "+55 123"])("recusa %j", (input) => {
    expect(normalizePhone(input)).toBeNull();
  });
});

describe("exibição e link", () => {
  it("formata celular brasileiro", () => {
    expect(formatPhone("5571999991234")).toBe("(71) 99999-1234");
  });
  it("monta o link com a mensagem escapada", () => {
    expect(whatsappLink("5571999991234", "Olá! Tudo bem?")).toBe("https://wa.me/5571999991234?text=Ol%C3%A1!%20Tudo%20bem%3F");
  });
});
