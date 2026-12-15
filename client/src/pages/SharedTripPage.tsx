import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Compass,
  Printer,
  Wallet,
} from "lucide-react";
import { tripsApi } from "../api/endpoints";
import { useLanguage } from "../context/LanguageContext";
import { AtmosphericBackdrop } from "../components/common/AtmosphericBackdrop";
import { DestinationGalleryCarousel } from "../components/common/DestinationGalleryCarousel";
import type { TripDTO } from "../types/api";
import {
  exportItineraryToPrint,
  extractErrorMessage,
  formatDateVi,
  formatVND,
  getRegionFallbackImage,
  renderMarkdownHtml,
} from "../utils/format";

export const SharedTripPage: React.FC = () => {
  const { shareSlug } = useParams<{ shareSlug: string }>();
  const { t } = useLanguage();
  const [trip, setTrip] = useState<TripDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!shareSlug) return;
    setLoading(true);
    setError(null);
    tripsApi
      .getPublicShared(shareSlug)
      .then(setTrip)
      .catch((err) =>
        setError(
          extractErrorMessage(
            err,
            "Link chia sẻ không tồn tại hoặc chủ chuyến đi đã tắt chế độ công khai."
          )
        )
      )
      .finally(() => setLoading(false));
  }, [shareSlug]);

  const activeMarkdown = useMemo(() => {
    if (!trip) return "";
    if (trip.userEdits.preferManualItinerary && trip.userEdits.manualItineraryMarkdown) {
      return trip.userEdits.manualItineraryMarkdown;
    }
    return trip.aiGenerated.itineraryMarkdown;
  }, [trip]);

  const renderedHtml = useMemo(
    () => renderMarkdownHtml(activeMarkdown),
    [activeMarkdown]
  );

  if (loading) {
    return (
      <div className="relative min-h-[calc(100vh-72px)] overflow-x-clip">
        <AtmosphericBackdrop image="/images/fallbacks/beach-island.jpg" />
        <div className="relative z-10 mx-auto max-w-4xl px-5 py-12">
          <div
            style={{ backgroundColor: "rgba(255, 255, 255, 0.14)" }}
            className="h-60 animate-pulse rounded-[24px]"
          />
          <div
            style={{ backgroundColor: "rgba(247, 243, 236, 0.78)" }}
            className="mt-6 h-80 animate-pulse rounded-[24px]"
          />
        </div>
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="relative flex min-h-[calc(100vh-72px)] items-center justify-center px-5 py-20">
        <AtmosphericBackdrop image="/images/fallbacks/beach-island.jpg" />
        <div
          style={{ backgroundColor: "#F7F3EC" }}
          className="relative z-10 max-w-lg rounded-[26px] border border-cream-200 p-10 text-center shadow-editorial-lg"
        >
          <Compass className="mx-auto h-10 w-10 text-terracotta-600" />
          <h1 className="mt-4 font-display text-2xl font-bold text-forest-950">
            Không tìm thấy lịch trình chia sẻ
          </h1>
          <p className="mt-2 text-sm text-ink-600">{error}</p>
          <Link
            to="/planner"
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-forest-900 px-6 py-2.5 text-sm font-semibold text-cream-50 hover:bg-forest-800"
          >
            Tự lập lịch trình của riêng bạn
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  const title =
    trip.userEdits.customTitle ||
    (trip.destination ? `Hành trình ${trip.destination}` : "Lịch trình TripMate Vietnam");
  const estimatedBudget =
    trip.aiGenerated.selectedPackage?.estimated_total_vnd ??
    trip.aiGenerated.requirements.budget_vnd ??
    null;

  return (
    <div className="relative min-h-[calc(100vh-72px)] overflow-x-clip">
      <AtmosphericBackdrop image="/images/fallbacks/beach-island.jpg" />

      <div className="relative z-10 mx-auto max-w-4xl px-5 py-10 pb-16 sm:px-8">
        <article
          style={{ backgroundColor: "#F7F3EC" }}
          className="overflow-hidden rounded-[26px] border border-cream-200 shadow-editorial-lg"
        >
          <div className="relative h-60 sm:h-72">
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
              alt={title}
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
                  "linear-gradient(180deg, rgba(12, 29, 22, 0.14) 0%, rgba(12, 29, 22, 0.30) 48%, rgba(10, 24, 18, 0.88) 100%)",
              }}
            />
            <div className="pointer-events-none absolute bottom-6 left-6 right-6 z-10 text-white">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#EFECE6]">
                {t("Lịch trình chia sẻ từ TripMate Vietnam", "Shared itinerary from TripMate Vietnam")}
              </p>
              <h1
                className="mt-1.5 font-display text-3xl font-bold sm:text-4xl"
                style={{ textShadow: "0 2px 14px rgba(10, 24, 18, 0.45)" }}
              >
                {title}
              </h1>
              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#EFECE6]">
                {trip.userEdits.startDate && (
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-4 w-4" />
                    Khởi hành: {formatDateVi(trip.userEdits.startDate)}
                  </span>
                )}
                {estimatedBudget && (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Wallet className="h-4 w-4" />
                    Dự kiến: {formatVND(estimatedBudget)}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cream-200 px-6 py-4 sm:px-8">
            <p className="text-xs font-medium text-ink-600">
              {trip.aiGenerated.selectedPackage
                ? `${trip.aiGenerated.selectedPackage.tier_label} • ${trip.aiGenerated.selectedPackage.transport_mode}`
                : "Lịch trình du lịch Việt Nam"}
            </p>
            <button
              type="button"
              onClick={() => exportItineraryToPrint(title, activeMarkdown)}
              className="inline-flex items-center gap-1.5 rounded-full border border-cream-300 bg-white px-4 py-1.5 text-xs font-semibold text-ink-900 hover:border-forest-900"
            >
              <Printer className="h-3.5 w-3.5" />
              In / Lưu PDF
            </button>
          </div>

          <div className="p-6 sm:p-8">
            {activeMarkdown ? (
              <div
                className="editorial-md max-w-none"
                dangerouslySetInnerHTML={{ __html: renderedHtml }}
              />
            ) : (
              <p className="text-sm text-ink-600">
                Chủ chuyến đi chưa hoàn thiện nội dung lịch trình chi tiết.
              </p>
            )}

            {trip.userEdits.checklist.length > 0 && (
              <div className="mt-8 border-t border-cream-200 pt-6">
                <h2 className="font-display text-xl font-bold text-forest-950">
                  Checklist chuẩn bị tham khảo
                </h2>
                <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {trip.userEdits.checklist.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center gap-2 rounded-xl bg-white px-3.5 py-2.5 text-sm text-ink-900"
                    >
                      <CheckCircle2
                        className={`h-4 w-4 shrink-0 ${
                          item.completed ? "text-forest-700" : "text-ink-400"
                        }`}
                      />
                      <span className={item.completed ? "text-ink-400 line-through" : ""}>
                        {item.label}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </article>

        {/* Frosted-Glass Bottom CTA */}
        <div
          style={{
            backgroundColor: "rgba(12, 29, 22, 0.50)",
            backdropFilter: "blur(18px)",
            WebkitBackdropFilter: "blur(18px)",
            border: "1px solid rgba(255, 255, 255, 0.18)",
          }}
          className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-[22px] p-6 text-white"
        >
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Muốn tùy chỉnh chuyến đi tương tự theo ngân sách của bạn?
            </h2>
            <p className="mt-1 text-sm text-[#DFD9CE]">
              TripMate sẽ đề xuất 3 gói riêng theo thời tiết và điểm xuất phát của bạn.
            </p>
          </div>
          <Link
            to="/planner"
            state={{
              initialPrompt: trip.destination
                ? `Tôi muốn đi ${trip.destination}, hãy giúp tôi lập 3 phương án phù hợp nhất.`
                : undefined,
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-cream-50 px-6 py-2.5 text-sm font-semibold text-forest-950 transition hover:bg-white"
          >
            Tạo lịch trình tương tự
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
};
