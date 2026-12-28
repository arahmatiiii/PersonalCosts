import type { Installment } from "../types";
import { normalizeDigits } from "./format";

export interface InstallmentStats {
  count: number;
  total: number;
  paid: number;
  remaining: number;
  monthlyAmount: number;
  active: number;
  completed: number;
  percent: number;
}

/** Number of installments already paid for one plan. */
export function paidInstallments(item: Installment): number {
  return Math.max(0, item.total - item.remaining);
}

/** Progress of one plan, capped to the 0–100 range for the progress bar. */
export function installmentPercent(item: Installment): number {
  if (item.total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((paidInstallments(item) / item.total) * 100)));
}

/** Aggregate counts only; installment data never reads income or expense transactions. */
export function installmentStats(items: Installment[]): InstallmentStats {
  const total = items.reduce((sum, item) => sum + Math.max(0, item.total), 0);
  const paid = items.reduce((sum, item) => sum + paidInstallments(item), 0);
  const remaining = items.reduce((sum, item) => sum + Math.max(0, item.remaining), 0);
  const monthlyAmount = items.reduce((sum, item) => sum + (item.remaining > 0 ? Math.max(0, item.amount ?? 0) : 0), 0);
  const completed = items.filter((item) => item.remaining <= 0).length;
  return {
    count: items.length,
    total,
    paid,
    remaining,
    monthlyAmount,
    active: items.length - completed,
    completed,
    percent: total > 0 ? Math.min(100, Math.max(0, Math.round((paid / total) * 100))) : 0,
  };
}

/** Parse a non-negative integer entered with Persian/Arabic digits or separators. */
export function parseInstallmentNumber(value: string): number | null {
  const normalized = normalizeDigits(value).replace(/[\s,٬،_]/g, "");
  if (!/^\d+$/.test(normalized)) return null;
  const number = Number(normalized);
  return Number.isSafeInteger(number) ? number : null;
}
