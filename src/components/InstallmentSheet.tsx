import { Trash2 } from "lucide-react";
import { useState } from "react";
import { faNum, tomanInputToRial } from "../lib/format";
import { parseInstallmentNumber } from "../lib/installments";
import { newId } from "../lib/id";
import { haptic } from "../lib/haptic";
import { useStore } from "../store/useStore";
import type { Installment } from "../types";
import Sheet from "./Sheet";

const TOTAL_CHOICES = Array.from({ length: 120 }, (_, i) => i + 1);

interface Props {
  /** Undefined means a new installment; otherwise every field starts from this item. */
  item?: Installment;
  onClose: () => void;
}

export default function InstallmentSheet({ item, onClose }: Props) {
  const { addInstallment, updateInstallment, deleteInstallment, showToast } = useStore();
  const [bankName, setBankName] = useState(item?.bankName ?? "");
  const [amountValue, setAmountValue] = useState(item?.amount ? faNum(item.amount / 10) : "");
  const [dueDayValue, setDueDayValue] = useState(item ? faNum(item.dueDay) : "");
  const [totalValue, setTotalValue] = useState(item ? String(item.total) : "");
  const [remainingValue, setRemainingValue] = useState(item ? String(item.remaining) : "");

  const amount = tomanInputToRial(amountValue);
  const dueDay = parseInstallmentNumber(dueDayValue);
  const total = parseInstallmentNumber(totalValue);
  const remaining = parseInstallmentNumber(remainingValue);

  // Keep the current value available when editing older records with an unusual count.
  const totalChoices = [...TOTAL_CHOICES];
  if (total !== null && total >= 0 && !totalChoices.includes(total)) totalChoices.push(total);
  totalChoices.sort((a, b) => a - b);
  const remainingChoices = total !== null && total > 0 ? Array.from({ length: Math.min(total, 120) + 1 }, (_, i) => i) : [];
  if (remaining !== null && remaining >= 0 && !remainingChoices.includes(remaining)) remainingChoices.push(remaining);
  remainingChoices.sort((a, b) => a - b);

  let error: string | null = null;
  if (!bankName.trim()) error = "نام بانک را وارد کن.";
  else if (amount === null || amount <= 0) error = "مبلغ هر قسط را به تومان وارد کن.";
  else if (dueDay === null || dueDay < 1 || dueDay > 31) error = "روز سررسید باید بین ۱ تا ۳۱ باشد.";
  else if (total === null || total < 1) error = "تعداد کل قسط‌ها را از فهرست انتخاب کن.";
  else if (remaining === null) error = "تعداد قسط‌های مانده را از فهرست انتخاب کن.";
  else if (remaining > total) error = "تعداد مانده نمی‌تواند از تعداد کل قسط‌ها بیشتر باشد.";

  const hasInput = [bankName, amountValue, dueDayValue, totalValue, remainingValue].some((value) => value.trim().length > 0);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (error || amount === null || amount <= 0 || dueDay === null || total === null || remaining === null) return;
    const values = { bankName: bankName.trim(), amount, dueDay, total, remaining };
    if (item) updateInstallment(item.id, values);
    else addInstallment({ id: newId(), ...values, createdAt: Date.now() });
    haptic();
    showToast(item ? "تغییرات قسط ذخیره شد" : "قسط اضافه شد");
    onClose();
  }

  function remove() {
    if (!item || !confirm(`قسط «${item.bankName}» حذف شود؟`)) return;
    deleteInstallment(item.id);
    showToast("قسط حذف شد", () => addInstallment(item));
    onClose();
  }

  return (
    <Sheet title={item ? "ویرایش قسط" : "قسط جدید"} onClose={onClose}>
      <form className="stack installment-form" onSubmit={submit}>
        <label className="installment-field">
          <span>نام بانک</span>
          <input
            value={bankName}
            onChange={(e) => setBankName(e.target.value)}
            placeholder="مثلاً بانک ملی"
            autoComplete="off"
            autoFocus
          />
        </label>

        <label className="installment-field">
          <span>مبلغ هر قسط (تومان)</span>
          <input
            className="num installment-amount-input"
            inputMode="numeric"
            value={amountValue}
            onChange={(e) => setAmountValue(e.target.value)}
            placeholder="مثلاً ۱٬۵۰۰٬۰۰۰"
            aria-label="مبلغ هر قسط به تومان"
          />
        </label>

        <div className="installment-form-grid">
          <label className="installment-field">
            <span>روز سررسید هر ماه</span>
            <input
              className="num"
              inputMode="numeric"
              value={dueDayValue}
              onChange={(e) => setDueDayValue(e.target.value)}
              placeholder="مثلاً ۱۰"
              aria-label="روز سررسید هر ماه"
            />
          </label>
          <label className="installment-field">
            <span>کل تعداد قسط‌ها</span>
            <select
              className="num"
              value={totalValue}
              onChange={(e) => setTotalValue(e.target.value)}
              aria-label="کل تعداد قسط‌ها"
            >
              <option value="">انتخاب کن</option>
              {totalChoices.map((choice) => (
                <option key={choice} value={String(choice)}>
                  {faNum(choice)}
                </option>
              ))}
            </select>
          </label>
          <label className="installment-field installment-remaining-field">
            <span>تعداد قسط‌های مانده</span>
            <select
              className="num"
              value={remainingValue}
              disabled={total === null || total < 1}
              onChange={(e) => setRemainingValue(e.target.value)}
              aria-label="تعداد قسط‌های مانده"
            >
              <option value="">انتخاب کن</option>
              {remainingChoices.map((choice) => (
                <option key={choice} value={String(choice)}>
                  {faNum(choice)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <span className="muted small">
          مبلغ را به تومان وارد کن و تعداد کل و مانده را از فهرست انتخاب کن. یادآور صبحگاهی سررسید در تنظیمات قابل فعال‌سازی است.
        </span>
        {hasInput && error && (
          <div className="warn-box" role="alert">
            {error}
          </div>
        )}

        <button type="submit" className="btn btn-primary btn-block" disabled={Boolean(error)}>
          {item ? "ذخیره تغییرات" : "افزودن قسط"}
        </button>
        {item && (
          <button type="button" className="danger-btn" onClick={remove}>
            <Trash2 size={16} /> حذف قسط
          </button>
        )}
      </form>
    </Sheet>
  );
}
