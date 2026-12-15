import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  BedDouble,
  BookmarkCheck,
  Check,
  CloudSun,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Printer,
  Save,
  ShieldCheck,
  TrainFront,
  Wallet,
} from "lucide-react";
import type { TravelPackageDTO } from "../../types/api";
import { useLanguage } from "../../context/LanguageContext";
import {
  exportItineraryToPrint,
  formatVND,
  getRegionFallbackImage,
  renderMarkdownHtml,
} from "../../utils/format";
import { DestinationGalleryCarousel } from "../common/DestinationGalleryCarousel";
import type { ResolvedDestinationMedia } from "./PackageCompareGrid";

interface ItineraryWorkspaceProps {
  tripId: string | null;
  selectedPackage: TravelPackageDTO | null;
  destinationMedia?: ResolvedDestinationMedia | null;
  aiItineraryMarkdown: string;
  manualItineraryMarkdown: string | null;
  preferManualItinerary: boolean;
  isAuthenticated: boolean;
  savingManual?: boolean;
  onSaveManualEdits: (manualMarkdown: string, preferManual: boolean) => Promise<void>;
  onQuickRefine: (prompt: string) => void;
  onRequestAuthToSave: () => void;
}

const QUICK_REFINEMENTS_VI = [
  "Giảm tổng ngân sách khoảng 15% nhưng vẫn giữ trải nghiệm đẹp",
  "Đổi nhịp độ lịch trình nhẹ nhàng hơn, nhiều thời gian nghỉ dưỡng",
  "Gợi ý thêm phương án đi tàu hỏa hoặc xe giường nằm để so sánh",
  "Bổ sung thêm quán ăn đặc sản địa phương giá bình dân",
];

const QUICK_REFINEMENTS_EN = [
  "Reduce total budget by ~15% while keeping great experiences",
  "Make the itinerary more relaxed with extra rest time",
  "Compare train or sleeper bus options alongside flights",
  "Add more authentic, budget-friendly local food spots",
];

export const ItineraryWorkspace: React.FC<ItineraryWorkspaceProps> = ({
  tripId,
  selectedPackage,
  destinationMedia,
  aiItineraryMarkdown,
  manualItineraryMarkdown,
  preferManualItinerary,
  isAuthenticated,
  savingManual = false,
  onSaveManualEdits,
  onQuickRefine,
  onRequestAuthToSave,
}) => {
  const { isEn, t } = useLanguage();
  const quickRefinements = isEn ? QUICK_REFINEMENTS_EN : QUICK_REFINEMENTS_VI;
  const [viewMode, setViewMode] = useState<"ai" | "manual">(
    preferManualItinerary && manualItineraryMarkdown ? "manual" : "ai"
  );
  const [draftManual, setDraftManual] = useState<string>(
    manualItineraryMarkdown ?? aiItineraryMarkdown
  );
  const [preferManual, setPreferManual] = useState<boolean>(preferManualItinerary);
  const [previewManual, setPreviewManual] = useState<boolean>(false);
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (manualItineraryMarkdown !== null) {
      setDraftManual(manualItineraryMarkdown);
    } else if (aiItineraryMarkdown && !draftManual) {
      setDraftManual(aiItineraryMarkdown);
    }
  }, [manualItineraryMarkdown, aiItineraryMarkdown]);

  useEffect(() => {
    setPreferManual(preferManualItinerary);
  }, [preferManualItinerary]);

  const activeMarkdown =
    viewMode === "manual" ? draftManual || aiItineraryMarkdown : aiItineraryMarkdown;

  const renderedHtml = useMemo(
    () => renderMarkdownHtml(activeMarkdown),
    [activeMarkdown]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeMarkdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handlePrint = () => {
    const title = selectedPackage
      ? `Lịch trình ${selectedPackage.destination_name} — ${selectedPackage.tier_label}`
      : "Lịch trình TripMate Vietnam";
    exportItineraryToPrint(title, activeMarkdown);
  };

  const handleSaveManual = async () => {
    if (!isAuthenticated || !tripId) {
      onRequestAuthToSave();
      return;
    }
    await onSaveManualEdits(draftManual, preferManual);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <section className="space-y-5">
      {/* Matte Ivory-Beige Summary Card */}
      <div
        style={{ backgroundColor: "#F7F3EC" }}
        className="overflow-hidden rounded-[22px] border border-cream-200 shadow-editorial-lg"
      >
        {selectedPackage && (
          <div className="h-48 w-full border-b border-cream-200 sm:h-56">
            <DestinationGalleryCarousel
              images={destinationMedia?.images}
              fallbackSrc={
                destinationMedia?.fallbackSrc ??
                getRegionFallbackImage(null, selectedPackage.destination_name)
              }
              alt={selectedPackage.destination_name}
              region={destinationMedia?.region}
              size="hero"
              indicatorPosition="bottom-center"
              priority
              className="h-full w-full"
            />
          </div>
        )}
        <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center rounded-full bg-forest-100 px-3 py-1 text-xs font-semibold text-forest-900">
                {selectedPackage?.tier_label ?? t("Lịch trình chi tiết", "Detailed itinerary")}
              </span>
              {selectedPackage?.weather_badge && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-600">
                  <CloudSun className="h-3.5 w-3.5 text-terracotta-600" />
                  {selectedPackage.weather_badge}
                </span>
              )}
            </div>
            <h2 className="mt-2.5 font-display text-2xl font-bold text-forest-950">
              {selectedPackage
                ? t(
                    `Kế hoạch du lịch ${selectedPackage.destination_name}`,
                    `${selectedPackage.destination_name} Travel Plan`
                  )
                : t("Lịch trình du lịch chi tiết", "Detailed Travel Itinerary")}
            </h2>
            {selectedPackage && (
              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-ink-600">
                <span className="inline-flex items-center gap-1.5">
                  <TrainFront className="h-3.5 w-3.5 text-forest-700" />
                  {selectedPackage.transport_mode}
                  {selectedPackage.travel_time ? ` (${selectedPackage.travel_time})` : ""}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <BedDouble className="h-3.5 w-3.5 text-forest-700" />
                  {selectedPackage.accommodation_type}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-cream-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-ink-900 transition hover:border-forest-900"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-forest-700" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? t("Đã chép", "Copied") : t("Sao chép", "Copy")}
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-cream-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-ink-900 transition hover:border-forest-900"
            >
              <Printer className="h-3.5 w-3.5" />
              {t("In / PDF", "Print / PDF")}
            </button>
            {isAuthenticated && tripId ? (
              <Link
                to={`/trips/${tripId}`}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-forest-900 px-4 py-1.5 text-xs font-semibold text-cream-50 transition hover:bg-forest-800"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {t("Checklist & Chi tiêu", "Checklist & Expenses")}
              </Link>
            ) : (
              <button
                type="button"
                onClick={onRequestAuthToSave}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-terracotta-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-terracotta-700"
              >
                <BookmarkCheck className="h-3.5 w-3.5" />
                {t("Lưu chuyến đi này", "Save this trip")}
              </button>
            )}
          </div>
        </div>

        {/* Hairline 4-column VND cost breakdown */}
        {selectedPackage && selectedPackage.cost_breakdown.length > 0 && (
          <div className="mt-5 border-t border-cream-200 pt-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-400">
                <Wallet className="h-3.5 w-3.5 text-terracotta-600" />
                {t("Dự trù chi phí theo hạng mục", "Itemized budget estimate")}
              </span>
              <span className="text-sm font-bold tabular-nums text-forest-950">
                {t("Tổng ước tính:", "Estimated total:")}{" "}
                {formatVND(selectedPackage.estimated_total_vnd)}{" "}
                <span className="text-xs font-normal text-ink-600">
                  ({t("Khoảng", "About")} {formatVND(selectedPackage.per_person_vnd)}{" "}
                  {t("/ người", "/ person")})
                </span>
              </span>
            </div>
            <div className="mt-3.5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
              {selectedPackage.cost_breakdown.map((item, idx) => (
                <div
                  key={`${item.category}-${idx}`}
                  className="border-l-2 border-cream-300 pl-3"
                >
                  <p className="text-xs font-medium text-ink-600">{item.category}</p>
                  <p className="mt-0.5 font-display text-base font-bold tabular-nums text-forest-950">
                    {formatVND(item.amount_vnd)}
                  </p>
                  {item.note && (
                    <p className="mt-0.5 text-[11px] leading-snug text-ink-400">
                      {item.note}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
        </div>
      </div>

      {/* Editorial Reading & Manual Edit Sheet */}
      <div
        style={{ backgroundColor: "#F7F3EC" }}
        className="rounded-[22px] border border-cream-200 shadow-editorial-lg"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cream-200 px-5 sm:px-6">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setViewMode("ai")}
              className={`-mb-px inline-flex items-center gap-1.5 border-b-2 py-3.5 text-xs font-semibold transition ${
                viewMode === "ai"
                  ? "border-forest-900 text-forest-950"
                  : "border-transparent text-ink-600 hover:text-ink-900"
              }`}
            >
              <FileText className="h-3.5 w-3.5 text-terracotta-600" />
              {t("Bản AI đề xuất", "AI Draft")}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!draftManual && aiItineraryMarkdown) {
                  setDraftManual(aiItineraryMarkdown);
                }
                setViewMode("manual");
              }}
              className={`-mb-px inline-flex items-center gap-1.5 border-b-2 py-3.5 text-xs font-semibold transition ${
                viewMode === "manual"
                  ? "border-forest-900 text-forest-950"
                  : "border-transparent text-ink-600 hover:text-ink-900"
              }`}
            >
              <Edit3 className="h-3.5 w-3.5 text-forest-700" />
              {t("Tự chỉnh sửa tay", "Manual Edit")}
              {preferManual && (
                <span className="rounded-full bg-forest-100 px-2 py-0.5 text-[10px] text-forest-900">
                  {t("Đang ưu tiên", "Preferred")}
                </span>
              )}
            </button>
          </div>

          {viewMode === "manual" && (
            <div className="flex flex-wrap items-center gap-2 py-2">
              <button
                type="button"
                onClick={() => setPreviewManual((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full border border-cream-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-ink-600 hover:border-forest-900 hover:text-forest-950"
              >
                {previewManual ? (
                  <Edit3 className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
                {previewManual ? t("Quay lại sửa", "Back to edit") : t("Xem trước", "Preview")}
              </button>
              <button
                type="button"
                disabled={savingManual}
                onClick={handleSaveManual}
                className="inline-flex items-center gap-1.5 rounded-full bg-forest-900 px-4 py-1.5 text-xs font-semibold text-cream-50 hover:bg-forest-800 disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                {savingManual ? t("Đang lưu...", "Saving...") : t("Lưu bản tự sửa", "Save manual edits")}
              </button>
            </div>
          )}
        </div>

        {viewMode === "manual" && (
          <div className="border-b border-cream-200 bg-forest-100 px-5 py-3 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-forest-950">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-forest-700" />
                {t(
                  "Bản chỉnh sửa tay được lưu tách biệt khỏi dữ liệu AI — khi bạn nhắn AI điều chỉnh sau này, nội dung bạn tự viết sẽ không bị ghi đè.",
                  "Manual edits are stored separately from AI drafts — future AI revisions will never overwrite your custom notes."
                )}
              </span>
              <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={preferManual}
                  onChange={(e) => setPreferManual(e.target.checked)}
                  className="h-4 w-4 rounded border-cream-300 text-forest-900 focus:ring-forest-900"
                />
                {t("Ưu tiên hiển thị bản này khi chia sẻ", "Show this version on public share links")}
              </label>
            </div>
            {savedNotice && (
              <p className="mt-2 text-xs font-semibold text-forest-800">
                {t("Đã lưu bản chỉnh sửa tay thành công!", "Manual edits saved successfully!")}
              </p>
            )}
          </div>
        )}

        <div className="p-5 sm:p-7">
          {viewMode === "manual" && !previewManual ? (
            <textarea
              value={draftManual}
              onChange={(e) => setDraftManual(e.target.value)}
              rows={18}
              placeholder="Bạn có thể tự do thêm giờ bay, tên khách sạn đã đặt hoặc chỉnh lại thứ tự điểm tham quan..."
              className="w-full rounded-2xl border border-cream-300 bg-white p-4 font-mono text-sm leading-relaxed text-ink-900 focus:border-forest-900 focus:outline-none"
            />
          ) : (
            <div
              className="editorial-md max-w-none"
              dangerouslySetInnerHTML={{ __html: renderedHtml }}
            />
          )}
        </div>
      </div>

      {/* Frosted Glass Quick Refinement Chips */}
      <div className="pt-1">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#DFD9CE]">
          {t("Gợi ý chỉnh nhanh lịch trình", "Quick refinement ideas")}
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {quickRefinements.map((text) => (
            <button
              key={text}
              type="button"
              onClick={() => onQuickRefine(text)}
              style={{
                backgroundColor: "rgba(12, 29, 22, 0.46)",
                backdropFilter: "blur(12px)",
                WebkitBackdropFilter: "blur(12px)",
                border: "1px solid rgba(255, 255, 255, 0.22)",
              }}
              className="rounded-full px-4 py-2 text-xs font-medium text-white transition hover:bg-cream-50 hover:text-forest-950"
            >
              {text}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
