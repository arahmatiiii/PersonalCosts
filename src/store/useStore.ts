import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Merge } from "../lib/ingest";
import { newId } from "../lib/id";
import { DEFAULT_SETTINGS, TAG_COLORS, type Bank, type FundTransfer, type Installment, type SmsRule, type Tag, type TagKind, type Transaction, type UnreadSms, type UserSettings } from "../types";

export type TabId = "home" | "history" | "stats" | "installments" | "settings";

export interface Toast {
  id: number;
  text: string;
  undo?: () => void;
}

export interface AppState {
  activeTab: TabId;
  transactions: Transaction[];
  banks: Bank[];
  tags: Tag[];
  settings: UserSettings;
  /** SMS from known banks that couldn't be read yet (newest first). */
  unread: UnreadSms[];
  transfers: FundTransfer[];
  /** Monthly installment plans; deliberately independent from transactions. */
  installments: Installment[];
  toast: Toast | null;

  setActiveTab: (t: TabId) => void;

  addTransactions: (txs: Transaction[]) => void;
  /** Fold second SMS of already-recorded expenses into them (see lib/ingest.ts findTwin). */
  applyMerges: (merges: Merge[]) => void;
  updateTransaction: (id: string, patch: Partial<Omit<Transaction, "id">>) => void;
  /** Tag a transaction; an expense can also say which «پول» paid for it. */
  tagTransaction: (id: string, tag: string, fund?: Pick<Transaction, "fund">) => void;
  deleteTransaction: (id: string) => void;
  /** Undo a merge: the folded-in SMS becomes its own transaction again. */
  splitMerged: (id: string) => void;

  addTransfer: (t: Omit<FundTransfer, "id">) => void;
  deleteTransfer: (id: string) => void;

  addInstallment: (item: Installment) => void;
  updateInstallment: (id: string, patch: Partial<Omit<Installment, "id">>) => void;
  deleteInstallment: (id: string) => void;

  addBank: (name: string, sender: string) => void;
  deleteBank: (id: string) => void;
  addBankRule: (bankId: string, rule: SmsRule) => void;
  deleteBankRule: (bankId: string, ruleId: string) => void;

  addUnread: (items: UnreadSms[]) => void;
  removeUnread: (ids: string[]) => void;

  addTag: (label: string, kind: TagKind) => void;
  deleteTag: (id: string) => void;

  saveSettings: (patch: Partial<UserSettings>) => void;
  importBackup: (data: BackupData) => void;
  showToast: (text: string, undo?: () => void) => void;
  hideToast: () => void;
}

export interface BackupData {
  version: 2 | 3 | 4 | 5 | 6;
  transactions: Transaction[];
  banks: Bank[];
  tags: Tag[];
  settings: UserSettings;
  transfers?: FundTransfer[];
  /** Optional so backups made by older versions still restore correctly. */
  installments?: Installment[];
}

const defaultTags = (): Tag[] => [
  { id: newId(), label: "اسنپ", color: TAG_COLORS[0], kind: "expense" },
  { id: newId(), label: "شارژ", color: TAG_COLORS[1], kind: "expense" },
  { id: newId(), label: "حقوق", color: TAG_COLORS[2], kind: "fund" },
];

function nextColor(tags: Tag[]): string {
  const used = new Set(tags.map((t) => t.color));
  return TAG_COLORS.find((c) => !used.has(c)) ?? TAG_COLORS[tags.length % TAG_COLORS.length];
}

/** Older installment records did not have an amount; keep them editable with a zero default. */
function normalizeInstallments(value: unknown): Installment[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((raw) => {
    if (!raw || typeof raw !== "object") return [];
    const item = raw as Installment;
    return [{ ...item, amount: typeof item.amount === "number" ? item.amount : 0 }];
  });
}

/** v1 → v2: banks become name + sender (placeholders dropped); the old 8 preset tags are replaced. */
export function migrate(persisted: unknown, version: number): unknown {
  const s = (persisted ?? {}) as Record<string, unknown>;
  if (version < 2) {
    type OldBank = { id: string; name: string; matchSenderIds?: string[] };
    s.banks = ((s.banks as OldBank[] | undefined) ?? []).flatMap((b) =>
      (b.matchSenderIds ?? []).filter((x) => x && !x.startsWith("VERIFY_ME")).slice(0, 1).map((sender) => ({ id: b.id, name: b.name, sender })),
    );
    const oldTags = (s.tags as { id: string; label: string; color: string }[] | undefined) ?? [];
    const oldPreset = ["خوراک", "رفت‌وآمد", "خرید خانه", "قبوض", "تفریح", "سلامت", "حقوق", "سایر"];
    const untouched = oldTags.length === oldPreset.length && oldTags.every((t) => oldPreset.includes(t.label));
    s.tags = untouched ? defaultTags().filter((t) => t.kind === "expense") : oldTags.map(({ id, label, color }) => ({ id, label, color }));
    s.transactions = ((s.transactions as Transaction[] | undefined) ?? []).map((t) =>
      (t.source as string) === "notification" ? { ...t, source: "sms" } : t,
    );
    delete s.debugLog;
    delete s.captureAll;
  }
  if (version < 3) s.tags = splitTagKinds((s.tags as Tag[] | undefined) ?? [], (s.transactions as Transaction[] | undefined) ?? []);
  if (version < 4) s.installments = Array.isArray(s.installments) ? s.installments : [];
  if (version < 5) s.installments = normalizeInstallments(s.installments);
  return s;
}

/**
 * v2 → v3: tags get a kind. A tag used on incomes becomes a «پول» tag, otherwise an expense tag; a
 * tag used on both is kept as one of each.
 */
export function splitTagKinds(tags: Omit<Tag, "kind">[], transactions: Transaction[]): Tag[] {
  const onIncome = new Set(transactions.filter((t) => t.type === "income" && t.tag).map((t) => t.tag));
  const onExpense = new Set(transactions.filter((t) => t.type === "expense" && t.tag).map((t) => t.tag));
  return tags.flatMap((t): Tag[] => {
    const base = { id: t.id, label: t.label, color: t.color };
    if (!onIncome.has(t.label)) return [{ ...base, kind: "expense" }];
    if (!onExpense.has(t.label)) return [{ ...base, kind: "fund" }];
    return [
      { ...base, kind: "expense" },
      { ...base, id: `${t.id}-fund`, kind: "fund" },
    ];
  });
}

export const useStore = create<AppState>()(
  persist(
    (set) => ({
      activeTab: "home",
      transactions: [],
      banks: [],
      tags: defaultTags(),
      settings: DEFAULT_SETTINGS,
      unread: [],
      transfers: [],
      installments: [],
      toast: null,

      setActiveTab: (activeTab) => set({ activeTab }),

      addTransactions: (txs) => {
        if (txs.length) set((s) => ({ transactions: [...txs, ...s.transactions] }));
      },
      applyMerges: (merges) => {
        if (!merges.length) return;
        const byId = new Map(merges.map((m) => [m.txId, m.patch]));
        set((s) => ({ transactions: s.transactions.map((t) => (byId.has(t.id) ? { ...t, ...byId.get(t.id) } : t)) }));
      },
      updateTransaction: (id, patch) =>
        set((s) => ({ transactions: s.transactions.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
      tagTransaction: (id, tag, fund) =>
        set((s) => ({
          transactions: s.transactions.map((t) => (t.id === id ? { ...t, tag, tagged: true, typeUncertain: false, ...fund } : t)),
        })),
      deleteTransaction: (id) => set((s) => ({ transactions: s.transactions.filter((t) => t.id !== id) })),
      splitMerged: (id) =>
        set((s) => {
          const t = s.transactions.find((x) => x.id === id);
          if (!t?.mergedText) return {};
          const twin: Transaction = {
            ...t,
            id: newId(),
            rawText: t.mergedText,
            captureId: t.mergedCaptureId,
            mergedText: undefined,
            mergedCaptureId: undefined,
            tag: null,
            fund: null,
            note: null,
            tagged: false,
            timestamp: t.timestamp + 1,
            createdAt: Date.now(),
          };
          const kept = { ...t, mergedText: undefined, mergedCaptureId: undefined };
          return { transactions: [twin, ...s.transactions.map((x) => (x.id === id ? kept : x))] };
        }),

      addTransfer: (t) => set((s) => ({ transfers: [{ ...t, id: newId() }, ...s.transfers] })),
      deleteTransfer: (id) => set((s) => ({ transfers: s.transfers.filter((t) => t.id !== id) })),

      addInstallment: (item) => set((s) => ({ installments: [item, ...s.installments] })),
      updateInstallment: (id, patch) =>
        set((s) => ({ installments: s.installments.map((item) => (item.id === id ? { ...item, ...patch } : item)) })),
      deleteInstallment: (id) => set((s) => ({ installments: s.installments.filter((item) => item.id !== id) })),

      addBank: (name, sender) => set((s) => ({ banks: [...s.banks, { id: newId(), name, sender }] })),
      deleteBank: (id) => set((s) => ({ banks: s.banks.filter((b) => b.id !== id), unread: s.unread.filter((u) => u.bankId !== id) })),
      addBankRule: (bankId, rule) => set((s) => ({ banks: s.banks.map((b) => (b.id === bankId ? { ...b, rules: [rule, ...(b.rules ?? [])] } : b)) })),
      deleteBankRule: (bankId, ruleId) =>
        set((s) => ({ banks: s.banks.map((b) => (b.id === bankId ? { ...b, rules: (b.rules ?? []).filter((r) => r.id !== ruleId) } : b)) })),

      addUnread: (items) =>
        set((s) => {
          const known = new Set(s.unread.map((u) => u.id));
          const fresh = items.filter((u) => !known.has(u.id));
          return fresh.length ? { unread: [...fresh.reverse(), ...s.unread].slice(0, 100) } : {};
        }),
      removeUnread: (ids) => set((s) => ({ unread: s.unread.filter((u) => !ids.includes(u.id)) })),

      addTag: (label, kind) => set((s) => ({ tags: [...s.tags, { id: newId(), label, color: nextColor(s.tags), kind }] })),
      deleteTag: (id) => set((s) => ({ tags: s.tags.filter((t) => t.id !== id) })),

      saveSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      importBackup: (d) =>
        set({
          transactions: d.transactions,
          banks: d.banks,
          tags: d.version >= 3 ? d.tags : splitTagKinds(d.tags, d.transactions),
          settings: { ...DEFAULT_SETTINGS, ...d.settings },
          transfers: d.transfers ?? [],
          installments: normalizeInstallments(d.installments),
        }),
      showToast: (text, undo) => set({ toast: { id: Date.now(), text, undo } }),
      hideToast: () => set({ toast: null }),
    }),
    {
      name: "personalcost-store",
      version: 5,
      migrate: (p, v) => migrate(p, v) as AppState,
      merge: (persisted, current) => {
        const p = persisted as Partial<AppState>;
        return {
          ...current,
          ...p,
          settings: { ...DEFAULT_SETTINGS, ...p.settings },
          installments: normalizeInstallments(Array.isArray(p.installments) ? p.installments : current.installments),
          activeTab: "home",
        };
      },
      // activeTab is not persisted: the app always opens on Home.
      partialize: (s) => ({
        transactions: s.transactions,
        banks: s.banks,
        tags: s.tags,
        settings: s.settings,
        unread: s.unread,
        transfers: s.transfers,
        installments: s.installments,
      }),
    },
  ),
);

export function makeBackup(s: AppState): BackupData {
  return {
    version: 6,
    transactions: s.transactions,
    banks: s.banks,
    tags: s.tags,
    settings: s.settings,
    transfers: s.transfers,
    installments: s.installments,
  };
}
