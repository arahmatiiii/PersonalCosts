import { CalendarClock, Landmark, Pencil, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { faNum } from "../lib/format";
import { installmentPercent, installmentStats, paidInstallments } from "../lib/installments";
import { useStore } from "../store/useStore";
import Amount from "./Amount";
import InstallmentSheet from "./InstallmentSheet";

export default function InstallmentsPage() {
  const installments = useStore((s) => s.installments);
  const [sheet, setSheet] = useState<string | "new" | null>(null);
  const stats = useMemo(() => installmentStats(installments), [installments]);
  const sorted = useMemo(
    () => [...installments].sort((a, b) => a.dueDay - b.dueDay || a.bankName.localeCompare(b.bankName, "fa")),
    [installments],
  );
  const selected = sheet && sheet !== "new" ? installments.find((item) => item.id === sheet) : undefined;

  return (
    <>
      <div className="section-head installment-page-head">
        <h1 className="page-title">اقساط</h1>
        <button type="button" className="btn btn-primary installment-add" onClick={() => setSheet("new")}>
          <Plus size={18} /> افزودن قسط
        </button>
      </div>
      <p className="muted small installment-intro">
        برای پیگیری قسط‌های ماهانه؛ این بخش به درآمد و هزینه‌ها ربطی ندارد و مبلغ و تعداد قسط‌ها را جدا نگه می‌دارد.
      </p>

      {installments.length > 0 ? (
        <>
          <section className="card installment-overview" aria-label="آمار اقساط">
            <div className="installment-overview-head">
              <span>
                <CalendarClock size={18} /> خلاصه‌ی اقساط
              </span>
              <b className="num">{faNum(stats.percent)}٪</b>
            </div>
            <div className="bar-track thick" aria-hidden="true">
              <div className="bar-fill" style={{ width: `${stats.percent}%` }} />
            </div>
            <div className="stat-grid">
              <div className="stat">
                <span className="muted small">کل قسط‌ها</span>
                <b className="num">{faNum(stats.total)}</b>
              </div>
              <div className="stat">
                <span className="muted small">پرداخت‌شده</span>
                <b className="num">{faNum(stats.paid)}</b>
              </div>
              <div className="stat">
                <span className="muted small">مانده</span>
                <b className="num">{faNum(stats.remaining)}</b>
              </div>
              <div className="stat">
                <span className="muted small">قرارداد تسویه‌شده</span>
                <b className="num">
                  {faNum(stats.completed)} <small>از {faNum(stats.count)}</small>
                </b>
              </div>
              <div className="stat wide">
                <span className="muted small">مبلغ ماهانه‌ی اقساط فعال</span>
                <Amount rial={stats.monthlyAmount} />
              </div>
            </div>
          </section>

          <section>
            <div className="section-title">
              قسط‌های شما <span className="num">({faNum(stats.count)})</span>
            </div>
            <div className="stack installment-list">
              {sorted.map((item) => {
                const paid = paidInstallments(item);
                const percent = installmentPercent(item);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="card installment-card"
                    onClick={() => setSheet(item.id)}
                    aria-label={`ویرایش قسط ${item.bankName}`}
                  >
                    <div className="installment-card-top">
                      <span className="installment-icon">
                        <Landmark size={18} />
                      </span>
                      <span className="grow">
                        <span className="installment-bank">{item.bankName}</span>
                        <span className="muted small">سررسید ماهانه: روز {faNum(item.dueDay)}</span>
                      </span>
                      <Pencil size={17} className="muted" />
                    </div>
                    <div className="installment-card-amount">
                      <span className="muted small">مبلغ هر قسط</span>
                      {item.amount > 0 ? <Amount rial={item.amount} /> : <span className="muted small">ثبت نشده</span>}
                    </div>
                    <div className="installment-card-numbers">
                      <span>
                        <b className="num">{faNum(item.remaining)}</b>
                        <small>مانده</small>
                      </span>
                      <span>
                        <b className="num">{faNum(paid)}</b>
                        <small>پرداخت‌شده</small>
                      </span>
                      <span>
                        <b className="num">{faNum(item.total)}</b>
                        <small>کل</small>
                      </span>
                    </div>
                    <div className="bar-track" aria-hidden="true">
                      <div className="bar-fill" style={{ width: `${percent}%` }} />
                    </div>
                    <div className="installment-card-foot">
                      <span className="muted small">{faNum(percent)}٪ پرداخت‌شده</span>
                      {item.remaining <= 0 ? (
                        <span className="status ok">تسویه‌شده</span>
                      ) : (
                        <span className="muted small">{faNum(item.remaining)} قسط باقی مانده</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </>
      ) : (
        <div className="card empty-card installment-empty">
          <span className="onboard-icon">
            <Landmark size={20} />
          </span>
          <b>هنوز قسطی ثبت نشده</b>
          <span>نام بانک، مبلغ، روز سررسید و تعداد قسط‌ها را وارد کن تا آمارش اینجا باشد.</span>
          <button type="button" className="btn btn-primary" onClick={() => setSheet("new")}>
            <Plus size={18} /> افزودن اولین قسط
          </button>
        </div>
      )}

      {sheet && (sheet === "new" || selected) && (
        <InstallmentSheet key={sheet} item={selected} onClose={() => setSheet(null)} />
      )}
    </>
  );
}
