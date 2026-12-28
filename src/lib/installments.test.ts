import { describe, expect, it } from "vitest";
import type { Installment } from "../types";
import { installmentPercent, installmentStats, paidInstallments, parseInstallmentNumber } from "./installments";

const item = (over: Partial<Installment> = {}): Installment => ({
  id: "one",
  bankName: "بانک نمونه",
  amount: 1_000_000,
  dueDay: 10,
  total: 24,
  remaining: 18,
  createdAt: 0,
  ...over,
});

describe("installment progress", () => {
  it("calculates paid, remaining and progress without using transactions", () => {
    const first = item();
    const finished = item({ id: "two", amount: 2_000_000, total: 12, remaining: 0 });
    expect(paidInstallments(first)).toBe(6);
    expect(installmentPercent(first)).toBe(25);
    expect(installmentPercent(finished)).toBe(100);
    expect(installmentStats([first, finished])).toEqual({
      count: 2,
      total: 36,
      paid: 18,
      remaining: 18,
      monthlyAmount: 1_000_000,
      active: 1,
      completed: 1,
      percent: 50,
    });
  });

  it("keeps progress bars bounded for incomplete or imported data", () => {
    expect(installmentPercent(item({ total: 0 }))).toBe(0);
    expect(installmentPercent(item({ total: 10, remaining: -2 }))).toBe(100);
    expect(installmentPercent(item({ total: 10, remaining: 20 }))).toBe(0);
  });
});

describe("installment number input", () => {
  it("accepts Persian digits and separators", () => {
    expect(parseInstallmentNumber("۲۴")).toBe(24);
    expect(parseInstallmentNumber("1,200")).toBe(1200);
  });

  it("rejects decimals, negative values and other text", () => {
    expect(parseInstallmentNumber("1.5")).toBeNull();
    expect(parseInstallmentNumber("-1")).toBeNull();
    expect(parseInstallmentNumber("چند قسط")).toBeNull();
  });
});
