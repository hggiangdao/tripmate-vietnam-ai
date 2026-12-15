import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  CheckSquare,
  Copy,
  Edit3,
  Eye,
  FileText,
  Globe,
  Lock,
  MessageSquare,
  Pencil,
  Plus,
  Printer,
  Receipt,
  Save,
  Share2,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { tripsApi } from "../api/endpoints";
import { useLanguage } from "../context/LanguageContext";
import { AtmosphericBackdrop } from "../components/common/AtmosphericBackdrop";
import { DestinationGalleryCarousel } from "../components/common/DestinationGalleryCarousel";
import { ExpenseSplitPanel } from "../components/trips/ExpenseSplitPanel";
import type {
  ChecklistItemDTO,
  ExpenseItemDTO,
  TripDTO,
  TripStatus,
} from "../types/api";
import {
  exportItineraryToPrint,
  extractErrorMessage,
  formatDateVi,
  formatVND,
  getRegionFallbackImage,
  renderMarkdownHtml,
} from "../utils/format";

type DetailTab = "itinerary" | "checklist" | "expenses" | "share";

const STATUS_TEXT: Record<TripStatus, string> = {
  draft: "Bản nháp",
  comparing: "Đang so sánh 3 gói",
  planned: "Đã chốt lịch trình",
  completed: "Đã hoàn thành",
};

const CHECKLIST_CATEGORIES: Array<{
  value: ChecklistItemDTO["category"];
  label: string;
}> = [
  { value: "booking", label: "Đặt vé & Phòng" },
  { value: "packing", label: "Hành lý & Đồ dùng" },
  { value: "document", label: "Giấy tờ tùy thân" },
  { value: "other", label: "Khác" },
];

const EXPENSE_CATEGORIES = [
  "Di chuyển",
  "Lưu trú",
  "Ăn uống & Cà phê",
  "Vé tham quan",
  "Mua sắm & Quà",
  "Khác",
];

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

export const TripDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { t } = useLanguage();
  const [trip, setTrip] = useState<TripDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTab>("itinerary");
  const [editingMeta, setEditingMeta] = useState(false);

  const [customTitle, setCustomTitle] = useState("");
  const [status, setStatus] = useState<TripStatus>("draft");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [personalNotes, setPersonalNotes] = useState("");
  const [manualMarkdown, setManualMarkdown] = useState("");
  const [preferManual, setPreferManual] = useState(false);
  const [itineraryView, setItineraryView] = useState<"ai" | "manual">("ai");
  const [previewManual, setPreviewManual] = useState(false);

  const [checklist, setChecklist] = useState<ChecklistItemDTO[]>([]);
  const [newCheckLabel, setNewCheckLabel] = useState("");
  const [newCheckCategory, setNewCheckCategory] =
    useState<ChecklistItemDTO["category"]>("packing");

  const [expenses, setExpenses] = useState<ExpenseItemDTO[]>([]);
  const [expTitle, setExpTitle] = useState("");
  const [expCategory, setExpCategory] = useState("Ăn uống & Cà phê");
  const [expAmount, setExpAmount] = useState("");
  const [expPaidBy, setExpPaidBy] = useState("Tôi");

  const [copiedShare, setCopiedShare] = useState(false);
  const [togglingShare, setTogglingShare] = useState(false);

  const hydrateFromTrip = (t: TripDTO) => {
    setTrip(t);
    setCustomTitle(
      t.userEdits.customTitle ??
        (t.destination ? `Hành trình ${t.destination}` : "Chuyến đi Việt Nam")
    );
    setStatus(t.status);
    setStartDate(toDateInputValue(t.userEdits.startDate));
    setEndDate(toDateInputValue(t.userEdits.endDate));
    setPersonalNotes(t.userEdits.personalNotes ?? "");
    setManualMarkdown(
      t.userEdits.manualItineraryMarkdown ?? t.aiGenerated.itineraryMarkdown ?? ""
    );
    setPreferManual(t.userEdits.preferManualItinerary);
    setItineraryView(
      t.userEdits.preferManualItinerary && t.userEdits.manualItineraryMarkdown
        ? "manual"
        : "ai"
    );
    setChecklist(t.userEdits.checklist ?? []);
    setExpenses(t.userEdits.actualExpenses ?? []);
  };

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
    tripsApi
      .getById(id)
      .then(hydrateFromTrip)
      .catch((err) =>
        setError(extractErrorMessage(err, "Không thể tải chi tiết chuyến đi."))
      )
      .finally(() => setLoading(false));
  }, [id]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const persistEdits = async (
    overrides?: Partial<{
      checklist: ChecklistItemDTO[];
      actualExpenses: ExpenseItemDTO[];
    }>,
    successMessage = "Đã lưu thay đổi thành công!"
  ) => {
    if (!trip) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await tripsApi.updateEdits(trip.id, {
        status,
        customTitle: customTitle.trim() || null,
        startDate: startDate
          ? new Date(`${startDate}T00:00:00.000Z`).toISOString()
          : null,
        endDate: endDate ? new Date(`${endDate}T00:00:00.000Z`).toISOString() : null,
        personalNotes,
        manualItineraryMarkdown: manualMarkdown.trim() ? manualMarkdown : null,
        preferManualItinerary: preferManual,
        checklist: overrides?.checklist ?? checklist,
        actualExpenses: overrides?.actualExpenses ?? expenses,
      });
      hydrateFromTrip(updated);
      setEditingMeta(false);
      showToast(successMessage);
    } catch (err) {
      setError(extractErrorMessage(err, "Không thể lưu thay đổi."));
    } finally {
      setSaving(false);
    }
  };

  const handleAddChecklistItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCheckLabel.trim()) return;
    const next: ChecklistItemDTO[] = [
      ...checklist,
      {
        id: `chk-${Date.now()}`,
        label: newCheckLabel.trim(),
        category: newCheckCategory,
        completed: false,
      },
    ];
    setChecklist(next);
    setNewCheckLabel("");
    await persistEdits({ checklist: next }, "Đã thêm vào checklist!");
  };

  const handleToggleChecklistItem = async (itemId: string) => {
    const next = checklist.map((item) =>
      item.id === itemId ? { ...item, completed: !item.completed } : item
    );
    setChecklist(next);
    await persistEdits({ checklist: next }, "Đã cập nhật checklist.");
  };

  const handleDeleteChecklistItem = async (itemId: string) => {
    const next = checklist.filter((item) => item.id !== itemId);
    setChecklist(next);
    await persistEdits({ checklist: next }, "Đã xóa mục checklist.");
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(expAmount.replace(/[^\d]/g, ""));
    if (!expTitle.trim() || !amount || amount <= 0) return;
    const next: ExpenseItemDTO[] = [
      {
        id: `exp-${Date.now()}`,
        title: expTitle.trim(),
        category: expCategory,
        amountVnd: amount,
        paidBy: expPaidBy.trim() || "Tôi",
        spentAt: new Date().toISOString(),
      },
      ...expenses,
    ];
    setExpenses(next);
    setExpTitle("");
    setExpAmount("");
    await persistEdits({ actualExpenses: next }, "Đã ghi nhận khoản chi tiêu!");
  };

  const handleDeleteExpense = async (expId: string) => {
    const next = expenses.filter((item) => item.id !== expId);
    setExpenses(next);
    await persistEdits({ actualExpenses: next }, "Đã xóa khoản chi tiêu.");
  };

  const handleToggleShare = async () => {
    if (!trip) return;
    setTogglingShare(true);
    try {
      const updated = await tripsApi.toggleShare(trip.id, !trip.sharing.isPublic);
      hydrateFromTrip(updated);
      showToast(
        updated.sharing.isPublic
          ? "Đã bật link chia sẻ công khai!"
          : "Đã tắt chế độ chia sẻ công khai."
      );
    } catch (err) {
      setError(extractErrorMessage(err, "Không thể thay đổi trạng thái chia sẻ."));
    } finally {
      setTogglingShare(false);
    }
  };

  const shareUrl =
    trip?.sharing.isPublic && trip.sharing.shareSlug
      ? `${window.location.origin}/share/${trip.sharing.shareSlug}`
      : "";

  const handleCopyShareUrl = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      // ignore
    }
  };

  const aiHtml = useMemo(
    () => renderMarkdownHtml(trip?.aiGenerated.itineraryMarkdown ?? ""),
    [trip?.aiGenerated.itineraryMarkdown]
  );

  const manualHtml = useMemo(() => renderMarkdownHtml(manualMarkdown), [manualMarkdown]);

  const estimatedBudget =
    trip?.aiGenerated.selectedPackage?.estimated_total_vnd ??
    trip?.aiGenerated.requirements.budget_vnd ??
    0;

  const actualTotal = useMemo(
    () => expenses.reduce((sum, item) => sum + item.amountVnd, 0),
    [expenses]
  );

  const budgetPercent =
    estimatedBudget > 0 ? Math.min(100, Math.round((actualTotal / estimatedBudget) * 100)) : 0;

  const checklistDoneCount = checklist.filter((c) => c.completed).length;

  if (loading) {
    return (
      <div className="relative min-h-[calc(100vh-72px)] overflow-x-clip">
        <AtmosphericBackdrop image="/images/fallbacks/highlands-pine.jpg" />
        <div className="relative z-10 mx-auto max-w-[1280px] px-5 py-10 sm:px-8">
          <div
            style={{ backgroundColor: "rgba(255, 255, 255, 0.12)" }}
            className="h-60 animate-pulse rounded-[24px]"
          />
          <div
            style={{ backgroundColor: "rgba(247, 243, 236, 0.75)" }}
            className="mt-6 h-96 animate-pulse rounded-[22px]"
          />
        </div>
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="relative flex min-h-[calc(100vh-72px)] items-center justify-center px-5 py-16">
        <AtmosphericBackdrop image="/images/fallbacks/highlands-pine.jpg" />
        <div
          style={{ backgroundColor: "#F7F3EC" }}
          className="relative z-10 rounded-[24px] border border-cream-200 p-10 text-center shadow-editorial-lg"
        >
          <p className="text-red-700">{error ?? "Không tìm thấy chuyến đi."}</p>
          <Link
            to="/trips"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-forest-900 px-6 py-2.5 text-sm font-semibold text-cream-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Quay lại Chuyến đi của tôi
          </Link>
        </div>
      </div>
    );
  }

  const activePrintMarkdown =
    itineraryView === "manual" && manualMarkdown
      ? manualMarkdown
      : trip.aiGenerated.itineraryMarkdown;
  const durationDays = trip.aiGenerated.requirements.duration_days;

  return (
    <div className="relative min-h-[calc(100vh-72px)] overflow-x-clip">
      <AtmosphericBackdrop image="/images/fallbacks/highlands-pine.jpg" />

      <div className="relative z-10 mx-auto max-w-[1280px] px-5 py-8 pb-16 sm:px-8">
        {/* Top breadcrumb & pill actions */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/trips"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#EFECE6] transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Chuyến đi của tôi
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportItineraryToPrint(customTitle, activePrintMarkdown)}
              style={{
                backgroundColor: "rgba(12, 29, 22, 0.48)",
                backdropFilter: "blur(12px)",
                WebkitBackdropFilter: "blur(12px)",
                border: "1px solid rgba(255, 255, 255, 0.28)",
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-cream-50 hover:text-forest-950"
            >
              <Printer className="h-3.5 w-3.5" />
              In / Xuất PDF
            </button>
            <Link
              to={`/planner?tripId=${trip.id}`}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-cream-50 px-4 py-1.5 text-xs font-semibold text-forest-950 shadow-sm transition hover:bg-white"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Mở trong AI Planner
            </Link>
          </div>
        </div>

        {/* Hero Cover + Ivory-Beige Metadata Strip */}
        <section
          style={{ backgroundColor: "#F7F3EC" }}
          className="overflow-hidden rounded-[24px] border border-cream-200 shadow-editorial-lg"
        >
          <div className="relative h-56 sm:h-64">
            <DestinationGalleryCarousel
              images={
                trip.coverImages && trip.coverImages.length > 0
                  ? trip.coverImages
                  : [
                      trip.userEdits.coverImageUrl ||
                        getRegionFallbackImage(trip.region, trip.destination),
                    ]
              }
              fallbackSrc={getRegionFallbackImage(trip.region, trip.destination)}
              alt={customTitle}
              region={trip.region ?? undefined}
              size="hero"
              indicatorPosition="top-right"
              priority
              className="h-full w-full"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, rgba(12, 29, 22, 0.14) 0%, rgba(12, 29, 22, 0.30) 50%, rgba(10, 24, 18, 0.88) 100%)",
              }}
            />
            <div className="pointer-events-none absolute bottom-5 left-6 right-6 z-10 text-white">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#EFECE6]">
                {trip.destination ?? "Việt Nam"}
                {trip.aiGenerated.selectedPackage
                  ? ` • ${trip.aiGenerated.selectedPackage.tier_label}`
                  : ""}
              </p>
              <h1
                className="mt-1 font-display text-2xl font-bold sm:text-3xl"
                style={{ textShadow: "0 2px 14px rgba(10, 24, 18, 0.45)" }}
              >
                {customTitle}
              </h1>
            </div>
          </div>

          {!editingMeta ? (
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-xs text-ink-600">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <span className="inline-flex items-center gap-1.5 font-medium text-ink-900">
                  <CalendarDays className="h-4 w-4 text-forest-700" />
                  {trip.userEdits.startDate
                    ? `${formatDateVi(trip.userEdits.startDate)}${
                        trip.userEdits.endDate
                          ? ` – ${formatDateVi(trip.userEdits.endDate)}`
                          : ""
                      }`
                    : durationDays
                    ? `${durationDays} ngày ${Math.max(1, durationDays - 1)} đêm`
                    : "Chưa chọn ngày đi"}
                </span>
                <span className="rounded-full bg-forest-100 px-3 py-0.5 font-semibold text-forest-900">
                  {STATUS_TEXT[status]}
                </span>
                {estimatedBudget > 0 && (
                  <span className="tabular-nums">
                    Dự kiến:{" "}
                    <strong className="text-forest-950">{formatVND(estimatedBudget)}</strong>
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setEditingMeta(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-cream-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-forest-950 transition hover:border-forest-900"
              >
                <Pencil className="h-3.5 w-3.5" />
                Chỉnh sửa thông tin
              </button>
            </div>
          ) : (
            <div className="border-t border-cream-200 p-5 sm:p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <div className="lg:col-span-2">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                    Tên chuyến đi
                  </label>
                  <input
                    type="text"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-cream-300 bg-white px-3 py-2 text-sm font-medium text-ink-900 focus:border-forest-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                    Ngày đi
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-cream-300 bg-white px-3 py-2 text-sm text-ink-900 focus:border-forest-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                    Ngày về
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-cream-300 bg-white px-3 py-2 text-sm text-ink-900 focus:border-forest-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                    Trạng thái
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TripStatus)}
                    className="mt-1 w-full rounded-xl border border-cream-300 bg-white px-3 py-2 text-sm text-ink-900 focus:border-forest-900 focus:outline-none"
                  >
                    <option value="draft">Bản nháp</option>
                    <option value="comparing">Đang so sánh</option>
                    <option value="planned">Đã chốt lịch</option>
                    <option value="completed">Đã hoàn thành</option>
                  </select>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    hydrateFromTrip(trip);
                    setEditingMeta(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-cream-300 bg-white px-4 py-2 text-xs font-semibold text-ink-600 hover:border-forest-900"
                >
                  <X className="h-3.5 w-3.5" />
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    void persistEdits(undefined, "Đã cập nhật thông tin chuyến đi!")
                  }
                  className="inline-flex items-center gap-1.5 rounded-full bg-forest-900 px-5 py-2 text-xs font-semibold text-cream-50 hover:bg-forest-800 disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  Lưu thay đổi
                </button>
              </div>
            </div>
          )}
        </section>

        {toast && (
          <div className="mt-4 rounded-xl bg-cream-50 px-4 py-2.5 text-sm font-semibold text-forest-950 shadow-sm">
            {toast}
          </div>
        )}
        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Underline Tabs floating cleanly over Misty Backdrop */}
        <div
          style={{ borderBottom: "1px solid rgba(255, 255, 255, 0.18)" }}
          className="mt-7 flex flex-wrap items-center gap-6"
        >
          {(
            [
              { id: "itinerary", label: t("Lịch trình & Ghi chú", "Itinerary & Notes"), icon: FileText },
              {
                id: "checklist",
                label: `Checklist (${checklistDoneCount}/${checklist.length})`,
                icon: CheckSquare,
              },
              {
                id: "expenses",
                label: `${t("Chi tiêu", "Expenses")} (${formatVND(actualTotal)})`,
                icon: Receipt,
              },
              { id: "share", label: t("Chia sẻ bạn bè", "Share Trip"), icon: Share2 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`-mb-px inline-flex min-h-[44px] items-center gap-2 border-b-2 pb-3 pt-2 text-sm font-semibold transition ${
                  active
                    ? "border-white text-white"
                    : "border-transparent text-white/70 hover:border-white/40 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: ITINERARY */}
        {activeTab === "itinerary" && (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div
              style={{ backgroundColor: "#F7F3EC" }}
              className="rounded-[22px] border border-cream-200 shadow-editorial-lg lg:col-span-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cream-200 px-5 sm:px-6">
                <div className="flex items-center gap-6">
                  <button
                    type="button"
                    onClick={() => setItineraryView("ai")}
                    className={`-mb-px inline-flex items-center gap-1.5 border-b-2 py-3.5 text-xs font-semibold transition ${
                      itineraryView === "ai"
                        ? "border-forest-900 text-forest-950"
                        : "border-transparent text-ink-600 hover:text-ink-900"
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5 text-terracotta-600" />
                    Bản AI đề xuất
                  </button>
                  <button
                    type="button"
                    onClick={() => setItineraryView("manual")}
                    className={`-mb-px inline-flex items-center gap-1.5 border-b-2 py-3.5 text-xs font-semibold transition ${
                      itineraryView === "manual"
                        ? "border-forest-900 text-forest-950"
                        : "border-transparent text-ink-600 hover:text-ink-900"
                    }`}
                  >
                    <Edit3 className="h-3.5 w-3.5 text-forest-700" />
                    Bản tự chỉnh sửa tay
                  </button>
                </div>

                {itineraryView === "manual" && (
                  <div className="flex items-center gap-2 py-2">
                    <button
                      type="button"
                      onClick={() => setPreviewManual((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-cream-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-ink-600 hover:border-forest-900"
                    >
                      {previewManual ? (
                        <Edit3 className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                      {previewManual ? "Soạn thảo" : "Xem trước"}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        void persistEdits(undefined, "Đã lưu bản chỉnh sửa tay!")
                      }
                      className="inline-flex items-center gap-1.5 rounded-full bg-forest-900 px-4 py-1.5 text-xs font-semibold text-cream-50 hover:bg-forest-800 disabled:opacity-60"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Lưu bản tay
                    </button>
                  </div>
                )}
              </div>

              {itineraryView === "manual" && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cream-200 bg-forest-100 px-5 py-3 text-xs text-forest-950 sm:px-6">
                  <span className="inline-flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-forest-700" />
                    Nội dung bạn chỉnh sửa tay được lưu tách biệt và không bị AI ghi đè.
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
                    <input
                      type="checkbox"
                      checked={preferManual}
                      onChange={(e) => setPreferManual(e.target.checked)}
                      className="h-4 w-4 rounded border-cream-300 text-forest-900"
                    />
                    Ưu tiên bản tự sửa khi chia sẻ
                  </label>
                </div>
              )}

              <div className="p-6">
                {itineraryView === "ai" ? (
                  trip.aiGenerated.itineraryMarkdown ? (
                    <div
                      className="editorial-md max-w-none"
                      dangerouslySetInnerHTML={{ __html: aiHtml }}
                    />
                  ) : (
                    <div className="py-10 text-center text-sm text-ink-600">
                      Chuyến đi này chưa chốt lịch trình chi tiết từ AI.{" "}
                      <Link
                        to={`/planner?tripId=${trip.id}`}
                        className="font-semibold text-forest-900 underline"
                      >
                        Mở trong AI Planner để chọn 1 trong 3 gói
                      </Link>
                    </div>
                  )
                ) : previewManual ? (
                  <div
                    className="editorial-md max-w-none"
                    dangerouslySetInnerHTML={{ __html: manualHtml }}
                  />
                ) : (
                  <textarea
                    value={manualMarkdown}
                    onChange={(e) => setManualMarkdown(e.target.value)}
                    rows={20}
                    placeholder="Nhập lịch trình bạn muốn tùy biến (hỗ trợ Markdown)..."
                    className="w-full rounded-2xl border border-cream-300 bg-white p-4 font-mono text-sm leading-relaxed text-ink-900 focus:border-forest-900 focus:outline-none"
                  />
                )}
              </div>
            </div>

            {/* Personal Notes */}
            <aside>
              <div
                style={{ backgroundColor: "#F7F3EC" }}
                className="rounded-[22px] border border-cream-200 p-5 shadow-editorial-lg"
              >
                <h2 className="font-display text-lg font-bold text-forest-950">
                  Ghi chú cá nhân
                </h2>
                <p className="mt-1 text-xs text-ink-600">
                  Lưu mã đặt phòng, số điện thoại nhà xe, giờ bay hoặc lưu ý riêng của nhóm.
                </p>
                <textarea
                  value={personalNotes}
                  onChange={(e) => setPersonalNotes(e.target.value)}
                  rows={8}
                  placeholder="VD: Mã đặt vé máy bay VN1234, nhận phòng lúc 14h00..."
                  className="mt-3 w-full rounded-2xl border border-cream-300 bg-white p-3.5 text-sm text-ink-900 focus:border-forest-900 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void persistEdits(undefined, "Đã lưu ghi chú cá nhân!")}
                  className="mt-3 inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full bg-forest-900 px-4 py-2 text-xs font-semibold text-cream-50 hover:bg-forest-800 disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  Lưu ghi chú
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* TAB 2: CHECKLIST */}
        {activeTab === "checklist" && (
          <div
            style={{ backgroundColor: "#F7F3EC" }}
            className="mt-6 rounded-[22px] border border-cream-200 p-6 shadow-editorial-lg"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-forest-950">
                  Checklist chuẩn bị hành lý &amp; thủ tục
                </h2>
                <p className="mt-1 text-xs text-ink-600">
                  Hoàn thành {checklistDoneCount}/{checklist.length} hạng mục
                </p>
              </div>
              <div className="h-2.5 w-48 overflow-hidden rounded-full bg-cream-200">
                <div
                  className="h-full rounded-full bg-forest-900 transition-all"
                  style={{
                    width: `${
                      checklist.length > 0
                        ? Math.round((checklistDoneCount / checklist.length) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>

            <form
              onSubmit={handleAddChecklistItem}
              className="mt-5 flex flex-col gap-2.5 sm:flex-row"
            >
              <input
                type="text"
                value={newCheckLabel}
                onChange={(e) => setNewCheckLabel(e.target.value)}
                placeholder="Thêm mục mới (VD: Đặt vé xe giường nằm, Mang áo khoác gió, CCCD)..."
                className="flex-1 rounded-full border border-cream-300 bg-white px-4 py-2.5 text-sm text-ink-900 focus:border-forest-900 focus:outline-none"
              />
              <select
                value={newCheckCategory}
                onChange={(e) =>
                  setNewCheckCategory(e.target.value as ChecklistItemDTO["category"])
                }
                className="rounded-full border border-cream-300 bg-white px-4 py-2.5 text-sm text-ink-900 focus:border-forest-900 focus:outline-none"
              >
                {CHECKLIST_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={saving || !newCheckLabel.trim()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-forest-900 px-6 py-2.5 text-sm font-semibold text-cream-50 hover:bg-forest-800 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Thêm mục
              </button>
            </form>

            {checklist.length === 0 ? (
              <p className="mt-8 rounded-2xl bg-white py-8 text-center text-sm text-ink-600">
                Chưa có mục nào. Hãy thêm các giấy tờ, đặt phòng và vật dụng cần mang cho chuyến đi.
              </p>
            ) : (
              <ul className="mt-6 divide-y divide-cream-200">
                {checklist.map((item) => {
                  const catLabel =
                    CHECKLIST_CATEGORIES.find((c) => c.value === item.category)?.label ??
                    "Khác";
                  return (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <label className="flex flex-1 cursor-pointer items-center gap-3">
                        <input
                          type="checkbox"
                          checked={item.completed}
                          onChange={() => void handleToggleChecklistItem(item.id)}
                          className="h-4 w-4 rounded border-cream-300 text-forest-900 focus:ring-forest-900"
                        />
                        <span
                          className={`text-sm ${
                            item.completed
                              ? "text-ink-400 line-through"
                              : "font-medium text-ink-900"
                          }`}
                        >
                          {item.label}
                        </span>
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-ink-600">
                          {catLabel}
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() => void handleDeleteChecklistItem(item.id)}
                        aria-label={`Xóa ${item.label}`}
                        className="rounded-full p-1.5 text-ink-400 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {/* TAB 3: ACTUAL EXPENSES */}
        {activeTab === "expenses" && (
          <div className="mt-6 space-y-5">
            <div
              style={{ backgroundColor: "#F7F3EC" }}
              className="grid grid-cols-1 divide-y divide-cream-200 rounded-[22px] border border-cream-200 shadow-editorial-lg md:grid-cols-3 md:divide-x md:divide-y-0"
            >
              <div className="p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-400">
                  Dự toán ban đầu
                </p>
                <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-forest-950">
                  {formatVND(estimatedBudget)}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-400">
                  Đã chi thực tế
                </p>
                <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-terracotta-700">
                  {formatVND(actualTotal)}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-400">
                  Chênh lệch ngân sách
                </p>
                <p
                  className={`mt-1.5 font-display text-2xl font-bold tabular-nums ${
                    estimatedBudget > 0 && actualTotal > estimatedBudget
                      ? "text-red-700"
                      : "text-forest-700"
                  }`}
                >
                  {estimatedBudget > 0
                    ? actualTotal > estimatedBudget
                      ? `Vượt ${formatVND(actualTotal - estimatedBudget)}`
                      : `Còn ${formatVND(estimatedBudget - actualTotal)}`
                    : "—"}
                </p>
              </div>
            </div>

            {estimatedBudget > 0 && (
              <div
                style={{
                  backgroundColor: "rgba(12, 29, 22, 0.44)",
                  border: "1px solid rgba(255, 255, 255, 0.16)",
                }}
                className="rounded-2xl px-5 py-3.5 text-white"
              >
                <div className="flex items-center justify-between text-xs font-medium text-[#EFECE6]">
                  <span>Tiến độ sử dụng ngân sách</span>
                  <span className="font-semibold tabular-nums text-white">
                    {budgetPercent}%
                  </span>
                </div>
                <div
                  style={{ backgroundColor: "rgba(255, 255, 255, 0.16)" }}
                  className="mt-2 h-2 overflow-hidden rounded-full"
                >
                  <div
                    className={`h-full rounded-full transition-all ${
                      actualTotal > estimatedBudget ? "bg-red-500" : "bg-cream-50"
                    }`}
                    style={{ width: `${budgetPercent}%` }}
                  />
                </div>
              </div>
            )}

            <div
              style={{ backgroundColor: "#F7F3EC" }}
              className="rounded-[22px] border border-cream-200 p-6 shadow-editorial-lg"
            >
              <h2 className="font-display text-xl font-bold text-forest-950">
                Ghi chép khoản chi tiêu thực tế
              </h2>
              <p className="mt-1 text-xs text-ink-600">
                Dữ liệu chi tiêu riêng tư — sẽ tự động ẩn đi khi bạn chia sẻ link chuyến đi cho người khác.
              </p>

              <form
                onSubmit={handleAddExpense}
                className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
              >
                <input
                  type="text"
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  placeholder="Khoản chi (VD: Vé cáp treo Fansipan)"
                  className="rounded-full border border-cream-300 bg-white px-4 py-2.5 text-sm text-ink-900 focus:border-forest-900 focus:outline-none lg:col-span-2"
                />
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  className="rounded-full border border-cream-300 bg-white px-4 py-2.5 text-sm text-ink-900 focus:border-forest-900 focus:outline-none"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="Số tiền (VNĐ)"
                  className="rounded-full border border-cream-300 bg-white px-4 py-2.5 text-sm tabular-nums text-ink-900 focus:border-forest-900 focus:outline-none"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={expPaidBy}
                    onChange={(e) => setExpPaidBy(e.target.value)}
                    placeholder="Ai trả"
                    className="w-24 rounded-full border border-cream-300 bg-white px-3.5 py-2.5 text-sm text-ink-900 focus:border-forest-900 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={saving || !expTitle.trim() || !expAmount}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-forest-900 px-4 py-2.5 text-sm font-semibold text-cream-50 hover:bg-forest-800 disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" />
                    Thêm
                  </button>
                </div>
              </form>

              {expenses.length === 0 ? (
                <p className="mt-6 rounded-2xl bg-white py-8 text-center text-sm text-ink-600">
                  Chưa có khoản chi tiêu nào được ghi nhận.
                </p>
              ) : (
                <div className="mt-6 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-cream-200 text-xs uppercase text-ink-400">
                        <th className="py-2.5 pr-4">Khoản chi</th>
                        <th className="py-2.5 pr-4">Danh mục</th>
                        <th className="py-2.5 pr-4">Người chi</th>
                        <th className="py-2.5 pr-4 text-right">Số tiền</th>
                        <th className="py-2.5 text-right">Xóa</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-cream-200">
                      {expenses.map((exp) => (
                        <tr key={exp.id}>
                          <td className="py-3 pr-4 font-medium text-ink-900">
                            {exp.title}
                          </td>
                          <td className="py-3 pr-4 text-xs text-ink-600">
                            {exp.category}
                          </td>
                          <td className="py-3 pr-4 text-xs text-ink-600">
                            {exp.paidBy}
                          </td>
                          <td className="py-3 pr-4 text-right font-semibold tabular-nums text-forest-950">
                            {formatVND(exp.amountVnd)}
                          </td>
                          <td className="py-3 text-right">
                            <button
                              type="button"
                              onClick={() => void handleDeleteExpense(exp.id)}
                              className="rounded-full p-1.5 text-ink-400 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            {/* Bảng Chia tiền nhóm & Quyết toán sau chuyến đi */}
            <ExpenseSplitPanel
              tripId={trip.id}
              tripTitle={customTitle}
              expenses={expenses}
              defaultTravelers={trip.aiGenerated.requirements.travelers}
              onPickPayer={(name) => setExpPaidBy(name)}
            />
          </div>
        )}

        {/* TAB 4: PUBLIC SHARE */}
        {activeTab === "share" && (
          <div
            style={{ backgroundColor: "#F7F3EC" }}
            className="mt-6 max-w-2xl rounded-[22px] border border-cream-200 p-6 shadow-editorial-lg sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-forest-950">
                  Chia sẻ lịch trình cho bạn bè đồng hành
                </h2>
                <p className="mt-1.5 text-sm text-ink-600">
                  Khi bật chia sẻ công khai, bất kỳ ai có đường dẫn đều có thể xem lịch trình, dự toán ngân sách và checklist.{" "}
                  <strong>Ghi chép chi tiêu thực tế cá nhân của bạn sẽ luôn được ẩn bảo mật.</strong>
                </p>
              </div>
              <span
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  trip.sharing.isPublic
                    ? "bg-forest-100 text-forest-900"
                    : "bg-white text-ink-600"
                }`}
              >
                {trip.sharing.isPublic ? (
                  <>
                    <Globe className="h-3.5 w-3.5" /> Đang công khai
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" /> Riêng tư
                  </>
                )}
              </span>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={togglingShare}
                onClick={() => void handleToggleShare()}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold transition ${
                  trip.sharing.isPublic
                    ? "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                    : "bg-forest-900 text-cream-50 hover:bg-forest-800"
                }`}
              >
                <Share2 className="h-4 w-4" />
                {trip.sharing.isPublic ? "Tắt chia sẻ công khai" : "Tạo link chia sẻ công khai"}
              </button>
            </div>

            {shareUrl && (
              <div className="mt-5 rounded-2xl border border-cream-200 bg-white p-4">
                <p className="text-xs font-semibold text-ink-600">
                  Đường dẫn chia sẻ (chỉ đọc):
                </p>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    className="flex-1 rounded-full border border-cream-300 bg-cream-50 px-4 py-2 text-xs text-ink-900"
                  />
                  <button
                    type="button"
                    onClick={handleCopyShareUrl}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-forest-900 px-5 py-2 text-xs font-semibold text-cream-50 hover:bg-forest-800"
                  >
                    {copiedShare ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    {copiedShare ? "Đã sao chép" : "Sao chép link"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
