import React, { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, Copy, Minus, Plus, UserPlus, Users, X } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import type { ExpenseItemDTO } from "../../types/api";
import {
  calculateExpenseSplit,
  formatSettlementSummaryText,
} from "../../utils/expenseSplit";
import { formatVND } from "../../utils/format";

interface ExpenseSplitPanelProps {
  tripId: string;
  tripTitle: string;
  expenses: ExpenseItemDTO[];
  defaultTravelers?: number | null;
  onPickPayer?: (name: string) => void;
}

function getMembersStorageKey(tripId: string): string {
  return `tripmate_split_members_${tripId}`;
}

function getCountStorageKey(tripId: string): string {
  return `tripmate_split_count_${tripId}`;
}

export const ExpenseSplitPanel: React.FC<ExpenseSplitPanelProps> = ({
  tripId,
  tripTitle,
  expenses,
  defaultTravelers,
  onPickPayer,
}) => {
  const { t } = useLanguage();
  const [extraMembers, setExtraMembers] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(getMembersStorageKey(tripId));
      if (!raw) return ["Tôi"];
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed)
        ? parsed.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
        : ["Tôi"];
    } catch {
      return ["Tôi"];
    }
  });

  const [targetCount, setTargetCount] = useState<number>(() => {
    const fallback = Math.max(1, Math.min(50, defaultTravelers ?? 2));
    try {
      const raw = localStorage.getItem(getCountStorageKey(tripId));
      if (!raw) return fallback;
      const parsed = Number(raw);
      return Number.isFinite(parsed) && parsed >= 1 ? Math.min(50, Math.floor(parsed)) : fallback;
    } catch {
      return fallback;
    }
  });

  const [newMemberName, setNewMemberName] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(getMembersStorageKey(tripId), JSON.stringify(extraMembers));
    } catch {
      // ignore storage quota errors
    }
  }, [tripId, extraMembers]);

  useEffect(() => {
    try {
      localStorage.setItem(getCountStorageKey(tripId), String(targetCount));
    } catch {
      // ignore storage quota errors
    }
  }, [tripId, targetCount]);

  const split = useMemo(
    () => calculateExpenseSplit(expenses, extraMembers, targetCount),
    [expenses, extraMembers, targetCount]
  );

  // Giữ targetCount luôn >= số thành viên thực tế đang có
  const effectiveCount = split.memberCount;
  const minAllowedCount = Math.max(1, split.payerCount);

  const payerNameKeys = useMemo(() => {
    const s = new Set<string>();
    for (const e of expenses) {
      const clean = (e.paidBy || "Tôi").trim().replace(/\s+/g, " ");
      if (clean) s.add(clean.toLocaleLowerCase("vi-VN"));
    }
    return s;
  }, [expenses]);

  const handleAdjustCount = (nextValue: number) => {
    const clamped = Math.max(minAllowedCount, Math.min(50, Math.floor(nextValue || 1)));
    // Nếu giảm số người xuống thấp hơn số tên đang lưu (mà tên đó chưa chi khoản nào), tự rút bớt tên cuối chưa chi
    if (clamped < split.namedMemberCount) {
      setExtraMembers((prev) => {
        const copy = [...prev];
        let currentNamed = split.namedMemberCount;
        for (let idx = copy.length - 1; idx >= 0 && currentNamed > clamped; idx -= 1) {
          const key = copy[idx]!.trim().replace(/\s+/g, " ").toLocaleLowerCase("vi-VN");
          if (!payerNameKeys.has(key)) {
            copy.splice(idx, 1);
            currentNamed -= 1;
          }
        }
        return copy;
      });
    }
    setTargetCount(clamped);
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newMemberName.trim().replace(/\s+/g, " ");
    if (!trimmed) return;
    const lower = trimmed.toLocaleLowerCase("vi-VN");
    const existsNamed = split.balances.some(
      (b) => !b.isPlaceholder && b.name.toLocaleLowerCase("vi-VN") === lower
    );
    if (!existsNamed) {
      const hasPlaceholderSlot = split.balances.some((b) => b.isPlaceholder);
      setExtraMembers((prev) => [...prev, trimmed]);
      // Nếu chưa có chỗ trống ("Người thứ X") thì tăng tổng số người lên 1;
      // nếu đang có chỗ trống (VD: đi 3 người, mới có Tôi & Hà + Người thứ 3) thì tên mới sẽ điền đúng vào chỗ trống đó!
      if (!hasPlaceholderSlot) {
        setTargetCount((prev) => Math.max(prev, split.namedMemberCount + 1));
      }
    }
    setNewMemberName("");
  };

  const handleRemoveMember = (name: string) => {
    setExtraMembers((prev) =>
      prev.filter(
        (m) => m.toLocaleLowerCase("vi-VN") !== name.toLocaleLowerCase("vi-VN")
      )
    );
    setTargetCount((prev) => Math.max(minAllowedCount, Math.min(prev, effectiveCount - 1)));
  };

  const handleCopySummary = async () => {
    try {
      const text = formatSettlementSummaryText(tripTitle, split);
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore
    }
  };

  const placeholderCount = split.balances.filter((b) => b.isPlaceholder).length;

  return (
    <section
      style={{ backgroundColor: "#F7F3EC" }}
      className="rounded-[22px] border border-cream-200 p-6 shadow-editorial-lg"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-terracotta-600">
            {t("Quyết toán sau chuyến đi", "Post-trip settlement")}
          </p>
          <h2 className="mt-1 font-display text-xl font-bold text-forest-950">
            {t("Chia tiền nhóm & đối chiếu dương / âm", "Group Expense Split & Settlement")}
          </h2>
          <p className="mt-1 text-xs text-ink-600">
            {t(
              "Công thức: Chênh lệch = Đã ứng trả − (Tổng chi ÷ Tổng số người đi). Đi 3 người mà chỉ 2 người trả tiền vẫn tự chia đều cho cả 3.",
              "Formula: Net = Paid − (Total ÷ Total Travelers). Even if 3 people travel and only 2 paid, costs still split equally across all 3."
            )}
          </p>
        </div>

        {split.totalVnd > 0 && split.memberCount > 1 && (
          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-cream-300 bg-white px-4 py-1.5 text-xs font-semibold text-forest-950 transition hover:border-forest-900"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-forest-700" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied
              ? t("Đã chép gửi nhóm", "Copied summary")
              : t("Sao chép bảng chia tiền", "Copy split summary")}
          </button>
        )}
      </div>

      {/* Total People Stepper + Named Members Bar */}
      <div className="mt-5 space-y-3 border-t border-cream-200 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Stepper: Tổng số người đi */}
          <div className="inline-flex items-center gap-2.5 rounded-full border border-cream-300 bg-white px-3.5 py-1.5">
            <Users className="h-3.5 w-3.5 text-forest-700" />
            <span className="text-xs font-semibold text-ink-700">
              {t("Tổng số người đi:", "Total travelers:")}
            </span>
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleAdjustCount(effectiveCount - 1)}
                disabled={effectiveCount <= minAllowedCount}
                aria-label="Giảm số người đi"
                className="flex h-6 w-6 items-center justify-center rounded-full border border-cream-300 text-forest-950 transition hover:bg-cream-100 disabled:opacity-35"
              >
                <Minus className="h-3 w-3" />
              </button>
              <input
                type="number"
                min={minAllowedCount}
                max={50}
                value={effectiveCount}
                onChange={(e) => handleAdjustCount(Number(e.target.value))}
                aria-label="Tổng số người đi chia tiền"
                className="w-11 text-center text-sm font-bold tabular-nums text-forest-950 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleAdjustCount(effectiveCount + 1)}
                disabled={effectiveCount >= 50}
                aria-label="Tăng số người đi"
                className="flex h-6 w-6 items-center justify-center rounded-full border border-cream-300 text-forest-950 transition hover:bg-cream-100 disabled:opacity-35"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
            <span className="text-xs text-ink-500">{t("người", "people")}</span>
          </div>

          {/* Add / Name Member Form */}
          <form onSubmit={handleAddMember} className="flex items-center gap-2">
            <input
              type="text"
              value={newMemberName}
              onChange={(e) => setNewMemberName(e.target.value)}
              placeholder={
                placeholderCount > 0
                  ? t("Đặt tên người chưa chi (VD: Linh)", "Name unpaid member (e.g. Linh)")
                  : t("Thêm tên người đi (VD: Hà, Linh...)", "Add member name (e.g. Ha, Linh...)")
              }
              className="w-56 rounded-full border border-cream-300 bg-white px-3.5 py-1.5 text-xs text-ink-900 placeholder:text-ink-400 focus:border-forest-900 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!newMemberName.trim()}
              className="inline-flex items-center gap-1 rounded-full bg-forest-900 px-3.5 py-1.5 text-xs font-semibold text-cream-50 transition hover:bg-forest-800 disabled:opacity-50"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {placeholderCount > 0 ? t("Đặt tên", "Name") : t("Thêm", "Add")}
            </button>
          </form>
        </div>

        {/* Member chips */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-ink-500">
            Danh sách chia đều ({split.memberCount}):
          </span>
          {split.balances.map((m) => (
            <span
              key={m.name}
              className={`inline-flex items-center gap-1 rounded-full py-1 pl-3 pr-2 text-xs font-semibold ${
                m.isPlaceholder
                  ? "border border-dashed border-terracotta-500/60 bg-cream-50 text-ink-600"
                  : "border border-cream-300 bg-white text-forest-950"
              }`}
            >
              <button
                type="button"
                onClick={() => onPickPayer?.(m.name)}
                title={`Chọn "${m.name}" làm người chi`}
                className="hover:text-terracotta-700"
              >
                {m.name}
                {m.paidVnd === 0 ? " (0đ)" : ""}
              </button>
              {m.expenseCount === 0 && split.memberCount > minAllowedCount && (
                <button
                  type="button"
                  onClick={() =>
                    m.isPlaceholder
                      ? handleAdjustCount(effectiveCount - 1)
                      : handleRemoveMember(m.name)
                  }
                  aria-label={`Bớt ${m.name}`}
                  className="rounded-full p-0.5 text-ink-400 hover:bg-red-50 hover:text-red-700"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          ))}
        </div>
        <p className="text-[11px] text-ink-400">
          Ví dụ đi <strong>3 người</strong> nhưng chỉ <strong>2 người ứng tiền</strong>: bạn chỉ cần chỉnh <strong>Tổng số người đi = 3</strong>, người thứ 3 (0đ) sẽ tự được tính phần cần chuyển trả cho 2 người kia.
        </p>
      </div>

      {/* Equal Share Strip */}
      <div className="mt-5 grid grid-cols-1 gap-3 rounded-2xl border border-cream-200 bg-white p-4 sm:grid-cols-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
            {t("Tổng chi thực tế", "Total spent")}
          </p>
          <p className="mt-0.5 font-display text-xl font-bold tabular-nums text-forest-950">
            {formatVND(split.totalVnd)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
            {t("Chia đều cho", "Split equally among")}
          </p>
          <p className="mt-0.5 font-display text-xl font-bold tabular-nums text-forest-950">
            {split.memberCount} {t("người", "people")}{" "}
            {split.payerCount > 0 && split.payerCount < split.memberCount && (
              <span className="font-sans text-xs font-medium text-ink-500">
                ({split.payerCount} {t("người đã ứng", "paid")})
              </span>
            )}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
            {t("Mức bình quân / người", "Equal share / person")}
          </p>
          <p className="mt-0.5 font-display text-xl font-bold tabular-nums text-terracotta-700">
            {formatVND(split.perPersonVnd)}
          </p>
        </div>
      </div>

      {/* Per-Member Balance Table */}
      {split.totalVnd === 0 ? (
        <p className="mt-5 rounded-2xl bg-white py-6 text-center text-sm text-ink-600">
          Hãy thêm các khoản chi tiêu ở khung phía trên (kèm tên người chi như <strong>Tôi, Hà</strong>) và chọn đúng <strong>Tổng số người đi</strong> để hệ thống tự tính chia đều.
        </p>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Balance per person */}
          <div className="overflow-x-auto lg:col-span-7">
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-ink-400">
              {t("Cân đối từng người", "Per-person balance")}
            </h3>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-cream-200 text-[11px] uppercase text-ink-400">
                  <th className="py-2 pr-3">{t("Thành viên", "Member")}</th>
                  <th className="py-2 pr-3 text-right">{t("Đã chi", "Paid")}</th>
                  <th className="py-2 text-right">{t("Chênh lệch", "Net balance")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {split.balances.map((b) => (
                  <tr key={b.name}>
                    <td className="py-3 pr-3 font-semibold text-forest-950">
                      {b.name}
                      {b.isPlaceholder && (
                        <span className="ml-1.5 text-[11px] font-normal text-ink-400">
                          {t("(chưa ứng)", "(unpaid)")}
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-3 text-right tabular-nums text-ink-600">
                      {formatVND(b.paidVnd)}
                    </td>
                    <td className="py-3 text-right">
                      {b.status === "creditor" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-forest-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-forest-900">
                          +{formatVND(b.netVnd)} · {t("Dương", "Owed")}
                        </span>
                      ) : b.status === "debtor" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-red-700">
                          −{formatVND(Math.abs(b.netVnd))} · {t("Âm", "Owes")}
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-cream-200 px-2.5 py-0.5 text-xs font-medium text-ink-600">
                          {t("Đã cân bằng", "Settled")}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Right: Settlement Transfers */}
          <div className="rounded-2xl border border-cream-200 bg-white p-4 lg:col-span-5">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-terracotta-600">
              {t("Ai cần chuyển cho ai", "Who pays whom")}
            </h3>

            {split.memberCount < 2 ? (
              <p className="mt-3 text-xs leading-relaxed text-ink-600">
                Hiện mới có 1 người. Hãy tăng <strong>Tổng số người đi</strong> (VD: 2 hoặc 3 người) ở thanh phía trên để tính chia tiền nhóm.
              </p>
            ) : split.transfers.length === 0 ? (
              <p className="mt-3 text-sm font-medium text-forest-800">
                Tuyệt vời! Mọi người đã chi đều nhau, không cần chuyển khoản thêm.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {split.transfers.map((t, idx) => (
                  <li
                    key={`${t.from}-${t.to}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-cream-200 bg-cream-50 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 font-semibold text-forest-950">
                      <span className="text-red-700">{t.from}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-ink-400" />
                      <span className="text-forest-900">{t.to}</span>
                    </div>
                    <span className="shrink-0 font-display text-sm font-bold tabular-nums text-forest-950">
                      {formatVND(t.amountVnd)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
