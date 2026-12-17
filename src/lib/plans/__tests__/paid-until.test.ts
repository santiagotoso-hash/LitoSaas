import { describe, expect, it } from "vitest";
import { addMonth, fromDay, isValidDay, paymentStatus, toDay } from "../paid-until";

const paid = fromDay("2027-02-10");

describe("paymentStatus", () => {
  it.each([
    ["2027-01-20T12:00:00-03:00", "ok", 21],
    ["2027-02-03T12:00:00-03:00", "due-soon", 7],
    ["2027-02-10T08:00:00-03:00", "due-soon", 0],
    // 23h30 em São Paulo já é dia 11 em UTC: ainda não está atrasada
    ["2027-02-10T23:30:00-03:00", "due-soon", 0],
    ["2027-02-11T00:30:00-03:00", "late", 1],
    ["2027-02-25T12:00:00-03:00", "late", 15],
  ])("%s -> %s (%i)", (now, kind, days) => {
    expect(paymentStatus(paid, new Date(now))).toEqual({ kind, days });
  });
});

describe("addMonth", () => {
  it.each([
    ["2027-01-10", "2027-02-10"],
    ["2027-01-31", "2027-02-28"],
    ["2028-01-31", "2028-02-29"],
    ["2027-12-15", "2028-01-15"],
    ["2027-03-31", "2027-04-30"],
  ])("%s -> %s", (from, to) => {
    expect(addMonth(from)).toBe(to);
  });
});

describe("dias", () => {
  it("ida e volta", () => {
    expect(toDay(fromDay("2027-06-01"))).toBe("2027-06-01");
  });
  it("recusa datas que não existem", () => {
    expect(isValidDay("2027-02-30")).toBe(false);
    expect(isValidDay("amanhã")).toBe(false);
    expect(isValidDay("2027-02-28")).toBe(true);
  });
});
