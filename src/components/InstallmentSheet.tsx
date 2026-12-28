import { Trash2 } from "lucide-react";
import { useState } from "react";
import { faNum } from "../lib/format";
import { parseInstallmentNumber } from "../lib/installments";
import { newId } from "../lib/id";
import { haptic } from "../lib/haptic";
import { useStore } from "../store/useStore";
import type { Installment } from "../types";
import Sheet from "./Sheet";

interface Props {
  /** Undefined means a new installment; otherwise every field starts from this item. */
  item?: Installment;
  onClose: () => void;
}

export default function InstallmentSheet({ item, onClose }: Props) {
  const { addInstallment, updateInstallment, deleteInstallment, showToast } = useStore();
  const [bankName, setBankName] = useState(item?.bankName ?? "");
  const [dueDayValue, setDueDayValue] = useState(item ? faNum(item.dueDay) : "");
  const [totalValue, setTotalValue] = useState(item ? faNum(item.total) : "");
  const [remainingValue, setRemainingValue] = useState(item ? faNum(item.remaining) : "");

  const dueDay = parseInstallmentNumber(dueDayValue);
  const total = parseInstallmentNumber(totalValue);
  const remaining = parseInstallmentNumber(remainingValue);

  let error: string | null = null;
  if (!bankName.trim()) error = "نام بانک را وارد کن.";
  else if (dueDay === null || dueDay < 1 || dueDay > 31) error = "روز سررسید باید بین ۱ تا ۳۱ باشد.";
  else if (total === null || total < 1) error = "تعداد کل قسط‌ها باید حداقل ۱ باشد.";
  else if (remaining === null) error = "تعداد قسط‌های مانده را وارد کن.";
  else if (remaining > total) error = "تعداد مانده نمی‌تواند از تعداد کل قسط‌ها بیشتر باشد.";

  const hasInput = [bankName, dueDayValue, totalValue, remainingValue].some((value) => value.trim().length > 0);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (error || dueDay === null || total === null || remaining === null) return;
    const values = { bankName: bankName.trim(), dueDay, total, remaining };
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
            <input
              className="num"
              inputMode="numeric"
              value={totalValue}
              onChange={(e) => setTotalValue(e.target.value)}
              placeholder="مثلاً ۲۴"
              aria-label="کل تعداد قسط‌ها"
            />
          </label>
          <label className="installment-field">
            <span>تعداد قسط‌های مانده</span>
            <input
              className="num"
              inputMode="numeric"
              value={remainingValue}
              onChange={(e) => setRemainingValue(e.target.value)}
              placeholder="مثلاً ۱۸"
              aria-label="تعداد قسط‌های مانده"
            />
          </label>
        </div>

        <span className="muted small">
          روز سررسید را به صورت عدد ماه (۱ تا ۳۱) وارد کن. این قسط‌ها جدا از درآمد و هزینه‌ها ذخیره می‌شوند.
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
