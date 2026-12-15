import type { ExpenseItemDTO } from "../types/api";
import { formatVND } from "./format";

export interface MemberBalance {
  name: string;
  paidVnd: number;
  shareVnd: number;
  netVnd: number;
  status: "creditor" | "debtor" | "settled";
  expenseCount: number;
  isPlaceholder?: boolean;
}

export interface SettlementTransfer {
  from: string;
  to: string;
  amountVnd: number;
}

export interface ExpenseSplitResult {
  totalVnd: number;
  memberCount: number;
  namedMemberCount: number;
  payerCount: number;
  perPersonVnd: number;
  balances: MemberBalance[];
  transfers: SettlementTransfer[];
}

function normalizeName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

/**
 * Tính chia tiền đều cho nhóm sau chuyến đi:
 * - Hỗ trợ nhập trực tiếp `targetMemberCount` (VD: đi 3 người nhưng chỉ 2 người chi tiền):
 *   hệ thống tự động bù chỗ trống ("Người thứ 3" với mức chi 0đ) để vẫn chia đều cho đủ 3 người.
 * - Mỗi người chịu mức bình quân: share = tổng chi / số thành viên
 * - Chênh lệch (net) = đã trả - bình quân
 *   + net > 0: Đang dương (ứng dư, cần nhận lại)
 *   + net < 0: Đang âm (trả thiếu, cần chuyển thêm)
 * - Thuật toán tham lam (greedy) tìm số lượt chuyển khoản ít nhất để tất cả về 0.
 */
export function calculateExpenseSplit(
  expenses: ExpenseItemDTO[],
  extraMembers: string[] = [],
  targetMemberCount = 1
): ExpenseSplitResult {
  // Bảo toàn cách viết hoa gốc nhưng gộp trùng không phân biệt hoa/thường
  const canonicalByKey = new Map<string, string>();
  const paidByKey = new Map<string, number>();
  const countByKey = new Map<string, number>();
  const placeholderKeys = new Set<string>();

  const registerMember = (rawName: string, isPlaceholder = false): string => {
    const clean = normalizeName(rawName) || "Tôi";
    const key = clean.toLocaleLowerCase("vi-VN");
    if (!canonicalByKey.has(key)) {
      canonicalByKey.set(key, clean);
      paidByKey.set(key, 0);
      countByKey.set(key, 0);
      if (isPlaceholder) {
        placeholderKeys.add(key);
      }
    }
    return key;
  };

  let totalVnd = 0;
  const payerKeySet = new Set<string>();
  for (const exp of expenses) {
    const key = registerMember(exp.paidBy || "Tôi");
    payerKeySet.add(key);
    paidByKey.set(key, (paidByKey.get(key) ?? 0) + exp.amountVnd);
    countByKey.set(key, (countByKey.get(key) ?? 0) + 1);
    totalVnd += exp.amountVnd;
  }

  for (const m of extraMembers) {
    if (normalizeName(m)) {
      registerMember(m);
    }
  }

  const namedMemberCount = canonicalByKey.size;

  // Nếu tổng số người đi lớn hơn số tên đã khai báo (VD: đi 3 người nhưng mới 2 người trả tiền),
  // tự bù các suất "Người thứ 3", "Người thứ 4"... với số tiền đã chi = 0đ.
  const desiredCount = Math.max(1, Math.floor(targetMemberCount || 1), namedMemberCount);
  let slotIndex = canonicalByKey.size + 1;
  while (canonicalByKey.size < desiredCount) {
    const candidateName = `Người thứ ${slotIndex}`;
    const candidateKey = candidateName.toLocaleLowerCase("vi-VN");
    if (!canonicalByKey.has(candidateKey)) {
      registerMember(candidateName, true);
    }
    slotIndex += 1;
  }

  const keys = Array.from(canonicalByKey.keys());
  const memberCount = keys.length;
  if (memberCount === 0) {
    return {
      totalVnd: 0,
      memberCount: 0,
      namedMemberCount: 0,
      payerCount: 0,
      perPersonVnd: 0,
      balances: [],
      transfers: [],
    };
  }

  const exactShare = totalVnd / memberCount;
  const perPersonVnd = Math.round(exactShare);

  const balances: MemberBalance[] = keys.map((key) => {
    const name = canonicalByKey.get(key)!;
    const paidVnd = paidByKey.get(key) ?? 0;
    const rawNet = paidVnd - exactShare;
    const netVnd = Math.round(rawNet);
    const status: MemberBalance["status"] =
      netVnd >= 500 ? "creditor" : netVnd <= -500 ? "debtor" : "settled";

    return {
      name,
      paidVnd,
      shareVnd: perPersonVnd,
      netVnd,
      status,
      expenseCount: countByKey.get(key) ?? 0,
      isPlaceholder: placeholderKeys.has(key),
    };
  });

  // Sắp xếp: người dương nhiều nhất lên đầu, người âm nhiều nhất xuống cuối
  balances.sort((a, b) => b.netVnd - a.netVnd);

  // Tối ưu số lượt chuyển khoản
  const creditors = balances
    .filter((b) => b.netVnd >= 500)
    .map((b) => ({ name: b.name, remain: b.paidVnd - exactShare }))
    .sort((a, b) => b.remain - a.remain);

  const debtors = balances
    .filter((b) => b.netVnd <= -500)
    .map((b) => ({ name: b.name, owe: exactShare - b.paidVnd }))
    .sort((a, b) => b.owe - a.owe);

  const transfers: SettlementTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i]!;
    const creditor = creditors[j]!;
    const settleAmount = Math.min(debtor.owe, creditor.remain);
    const rounded = Math.round(settleAmount);

    if (rounded >= 500) {
      transfers.push({
        from: debtor.name,
        to: creditor.name,
        amountVnd: rounded,
      });
    }

    debtor.owe -= settleAmount;
    creditor.remain -= settleAmount;

    if (debtor.owe < 500) i += 1;
    if (creditor.remain < 500) j += 1;
  }

  return {
    totalVnd,
    memberCount,
    namedMemberCount,
    payerCount: payerKeySet.size,
    perPersonVnd,
    balances,
    transfers,
  };
}

export function formatSettlementSummaryText(
  tripTitle: string,
  split: ExpenseSplitResult
): string {
  const lines: string[] = [
    `BẢNG CHIA TIỀN CHUYẾN ĐI: ${tripTitle}`,
    `- Tổng chi cả nhóm: ${formatVND(split.totalVnd)}`,
    `- Chia đều ${split.memberCount} người: ${formatVND(split.perPersonVnd)} / người`,
    "",
    "1. Cân đối từng thành viên:",
    ...split.balances.map((b) => {
      const sign = b.netVnd > 0 ? "+" : "";
      const tag =
        b.status === "creditor"
          ? "Đang dương (nhận lại)"
          : b.status === "debtor"
          ? "Đang âm (cần trả)"
          : "Đã cân bằng";
      return `• ${b.name}: đã chi ${formatVND(b.paidVnd)} → ${sign}${formatVND(b.netVnd)} (${tag})`;
    }),
  ];

  if (split.transfers.length > 0) {
    lines.push("", "2. Gợi ý chuyển khoản chốt sổ:");
    for (const t of split.transfers) {
      lines.push(`• ${t.from} → chuyển cho ${t.to}: ${formatVND(t.amountVnd)}`);
    }
  } else if (split.totalVnd > 0) {
    lines.push("", "Mọi người trong nhóm đã chia đều, không cần chuyển thêm!");
  }

  return lines.join("\n");
}
