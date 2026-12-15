import React from "react";
import { ArrowRight, Calendar, Compass, Heart, MapPin, Utensils, X } from "lucide-react";
import type { DestinationDTO } from "../../types/api";
import { useLanguage } from "../../context/LanguageContext";
import { formatVND } from "../../utils/format";
import { DestinationGalleryCarousel } from "../common/DestinationGalleryCarousel";

interface DestinationDetailModalProps {
  destination: DestinationDTO | null;
  onClose: () => void;
  onToggleFavorite: (dest: DestinationDTO, e: React.MouseEvent) => void;
  onPlanWithAI: (dest: DestinationDTO) => void;
}

export const DestinationDetailModal: React.FC<DestinationDetailModalProps> = ({
  destination,
  onClose,
  onToggleFavorite,
  onPlanWithAI,
}) => {
  const { t } = useLanguage();
  if (!destination) return null;

  return (
    <div
      style={{
        backgroundColor: "rgba(12, 29, 22, 0.62)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
      }}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dest-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="my-8 w-full max-w-2xl overflow-hidden rounded-3xl border border-cream-200 bg-cream-50 shadow-editorial-lg animate-fade-up"
      >
        <div className="relative h-64 sm:h-72">
          <DestinationGalleryCarousel
            images={
              destination.images && destination.images.length > 0
                ? destination.images
                : [destination.imageUrl]
            }
            fallbackSrc={destination.fallbackImageUrl}
            alt={destination.name}
            region={destination.region}
            size="hero"
            indicatorPosition="top-center"
            className="h-full w-full"
            priority
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(12, 29, 22, 0.16) 0%, rgba(12, 29, 22, 0.25) 45%, rgba(12, 29, 22, 0.86) 100%)",
            }}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết"
            style={{
              backgroundColor: "rgba(12, 29, 22, 0.56)",
              backdropFilter: "blur(10px)",
              WebkitBackdropFilter: "blur(10px)",
              border: "1px solid rgba(255, 255, 255, 0.25)",
            }}
            className="absolute right-4 top-4 z-30 flex h-10 w-10 items-center justify-center rounded-full text-white transition hover:bg-forest-950"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="pointer-events-none absolute bottom-5 left-6 right-6 z-10 text-white">
            <span className="mb-1.5 inline-block text-xs font-semibold uppercase tracking-[0.14em] text-[#F3EFE8]">
              {destination.region} • {destination.province}
            </span>
            <h2 id="dest-modal-title" className="font-display text-3xl font-bold">
              {destination.name}
            </h2>
          </div>
        </div>

        <div className="space-y-6 p-6 sm:p-8">
          <p className="text-sm leading-relaxed text-ink-900 sm:text-base">
            {destination.description}
          </p>

          {/* Hairline 3-tier reference daily costs */}
          <div className="border-y border-cream-200 py-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-ink-400">
              {t("Chi phí tham khảo / người / ngày", "Estimated daily cost / person")}
            </h3>
            <div className="grid grid-cols-3 divide-x divide-cream-200">
              <div className="pr-3">
                <span className="block text-xs text-ink-600">{t("Tiết kiệm", "Budget")}</span>
                <strong className="mt-0.5 block text-base font-bold tabular-nums text-forest-950">
                  {formatVND(destination.dailyCostVnd.budget)}
                </strong>
              </div>
              <div className="px-3">
                <span className="block text-xs font-semibold text-forest-800">
                  {t("Cân bằng", "Balanced")}
                </span>
                <strong className="mt-0.5 block text-base font-bold tabular-nums text-forest-950">
                  {formatVND(destination.dailyCostVnd.balanced)}
                </strong>
              </div>
              <div className="pl-3">
                <span className="block text-xs text-terracotta-700">{t("Trải nghiệm", "Experience")}</span>
                <strong className="mt-0.5 block text-base font-bold tabular-nums text-forest-950">
                  {formatVND(destination.dailyCostVnd.experience)}
                </strong>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-bold text-forest-950">
                <Compass className="h-4 w-4 text-forest-700" />
                {t("Điểm nổi bật", "Top Highlights")}
              </h3>
              <ul className="space-y-1.5 text-sm text-ink-600">
                {destination.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-2">
                    <span className="font-bold text-terracotta-600">•</span>
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-bold text-forest-950">
                <Utensils className="h-4 w-4 text-terracotta-600" />
                {t("Đặc sản nên thử", "Must-Try Local Food")}
              </h3>
              <ul className="space-y-1.5 text-sm text-ink-600">
                {destination.signatureFoods.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <span className="font-bold text-forest-700">•</span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-ink-600">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-forest-700" />
              <strong>{t("Mùa đẹp:", "Best months:")}</strong>{" "}
              {t(`Tháng ${destination.bestMonths.join(", ")}`, `Months ${destination.bestMonths.join(", ")}`)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-terracotta-600" />
              <strong>{t("Nên đi:", "Recommended:")}</strong>{" "}
              {destination.recommendedDays.join("–")} {t("ngày", "days")}
            </span>
          </div>

          {/* Rounded-full pill buttons matching Home language, zero AI sparkles */}
          <div className="flex flex-col gap-3 border-t border-cream-200 pt-5 sm:flex-row">
            <button
              type="button"
              onClick={() => onPlanWithAI(destination)}
              className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-full bg-forest-900 px-6 py-3 text-sm font-semibold text-cream-50 transition hover:bg-forest-800 active:scale-[0.98]"
            >
              {t(
                `Lên lịch trình đi ${destination.name} với AI`,
                `Plan ${destination.name} trip with AI`
              )}
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={(e) => onToggleFavorite(destination, e)}
              className={`flex min-h-[46px] items-center justify-center gap-2 rounded-full border px-5 py-3 text-sm font-semibold transition-colors ${
                destination.isFavorite
                  ? "border-terracotta-600 bg-terracotta-100 text-terracotta-700"
                  : "border-cream-300 bg-white text-forest-950 hover:border-forest-900"
              }`}
            >
              <Heart className={`h-4 w-4 ${destination.isFavorite ? "fill-current" : ""}`} />
              {destination.isFavorite
                ? t("Đã yêu thích", "Favorited")
                : t("Lưu yêu thích", "Save favorite")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
