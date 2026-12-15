import React from "react";
import {
  ArrowRight,
  BedDouble,
  Check,
  CloudSun,
  Compass,
  Info,
  TrainFront,
} from "lucide-react";
import type { PackageTier, TravelPackageDTO } from "../../types/api";
import { formatVND, getRegionFallbackImage } from "../../utils/format";
import { DestinationGalleryCarousel } from "../common/DestinationGalleryCarousel";

export interface ResolvedDestinationMedia {
  images: string[];
  fallbackSrc: string;
  region?: string;
}

interface PackageCompareGridProps {
  packages: TravelPackageDTO[];
  selectedTier?: PackageTier | null;
  disabled?: boolean;
  resolveMedia?: (destinationId: string, destinationName: string) => ResolvedDestinationMedia;
  onSelectPackage: (tier: PackageTier) => void;
}

const TIER_META: Record<
  PackageTier,
  {
    eyebrow: string;
    badgeClass: string;
    buttonClass: string;
  }
> = {
  budget: {
    eyebrow: "Tối ưu chi phí",
    badgeClass: "bg-cream-200 text-ink-600",
    buttonClass:
      "border border-forest-900 text-forest-900 bg-white hover:bg-forest-900 hover:text-cream-50",
  },
  balanced: {
    eyebrow: "Hài hòa & thoải mái",
    badgeClass: "bg-terracotta-100 text-terracotta-700",
    buttonClass: "bg-forest-900 text-cream-50 hover:bg-forest-800",
  },
  experience: {
    eyebrow: "Nghỉ dưỡng trọn vẹn",
    badgeClass: "bg-forest-100 text-forest-900",
    buttonClass: "bg-terracotta-600 text-white hover:bg-terracotta-700",
  },
};

export const PackageCompareGrid: React.FC<PackageCompareGridProps> = ({
  packages,
  selectedTier,
  disabled = false,
  resolveMedia,
  onSelectPackage,
}) => {
  if (packages.length === 0) return null;

  return (
    <section aria-label="So sánh 3 gói chuyến đi" className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#E7E2D8]">
          3 phương án dành cho bạn
        </p>
        <h2
          className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl"
          style={{ textShadow: "0 2px 16px rgba(10, 24, 18, 0.35)" }}
        >
          So sánh 3 phương án tối ưu cho bạn
        </h2>
        <p className="mt-1 text-sm text-[#DFD9CE]">
          Chọn 1 gói để xem lịch trình chi tiết từng buổi và bảng dự trù đầy đủ.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {packages.map((pkg) => {
          const meta = TIER_META[pkg.tier];
          const isSelected = selectedTier === pkg.tier;
          const isHighlighted = pkg.recommended || pkg.tier === "balanced";

          const media = resolveMedia
            ? resolveMedia(pkg.destination_id, pkg.destination_name)
            : {
                images: [],
                fallbackSrc: getRegionFallbackImage(null, pkg.destination_name),
              };

          return (
            <article
              key={`${pkg.tier}-${pkg.destination_id}`}
              style={{ backgroundColor: "#F7F3EC" }}
              className={`flex flex-col rounded-[22px] border p-5 shadow-editorial-lg transition-all duration-300 hover:-translate-y-0.5 ${
                isSelected
                  ? "border-forest-900 ring-2 ring-cream-50"
                  : isHighlighted
                  ? "border-terracotta-600"
                  : "border-cream-200"
              }`}
            >
              {/* Destination Multi-Photo Preview */}
              <div className="mb-4 h-36 w-full overflow-hidden rounded-2xl border border-cream-200">
                <DestinationGalleryCarousel
                  images={media.images}
                  fallbackSrc={media.fallbackSrc}
                  alt={pkg.destination_name}
                  region={media.region}
                  size="compact"
                  indicatorPosition="bottom-center"
                  className="h-full w-full"
                />
              </div>

              {/* Header */}
              <div>
                <span
                  className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] font-semibold ${meta.badgeClass}`}
                >
                  {pkg.recommended ? "Đề xuất phù hợp nhất" : meta.eyebrow}
                </span>
                <h3 className="mt-2.5 font-display text-xl font-bold text-forest-950">
                  {pkg.tier_label}
                </h3>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-forest-800">
                  <Compass className="h-3.5 w-3.5 shrink-0 text-terracotta-600" />
                  <span>
                    {pkg.destination_name}
                    {pkg.province ? `, ${pkg.province}` : ""}
                  </span>
                </p>
              </div>

              {/* Price block — unobstructed single line */}
              <div className="mt-4 border-y border-cream-200 py-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-400">
                  Tổng chi phí dự kiến
                </p>
                <p className="mt-1 whitespace-nowrap font-display text-[22px] font-bold leading-tight tabular-nums text-forest-950">
                  {formatVND(pkg.estimated_total_vnd)}
                </p>
                <p className="mt-1 text-xs tabular-nums text-ink-600">
                  Khoảng {formatVND(pkg.per_person_vnd)} / người
                </p>
                {pkg.budget_status && (
                  <p className="mt-1 text-xs font-medium text-forest-800">
                    {pkg.budget_status}
                  </p>
                )}
              </div>

              {/* Summary reason */}
              <p className="mt-3.5 text-xs leading-relaxed text-ink-600">
                {pkg.reason || pkg.tagline}
              </p>

              {/* Key specs */}
              <div className="mt-3.5 space-y-2 border-t border-cream-200 pt-3.5 text-xs text-ink-900">
                <div className="flex items-start gap-2">
                  <CloudSun className="mt-0.5 h-3.5 w-3.5 shrink-0 text-terracotta-600" />
                  <span>{pkg.weather_badge || "Thời tiết đang cập nhật"}</span>
                </div>
                <div className="flex items-start gap-2">
                  <TrainFront className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest-700" />
                  <span>
                    {pkg.transport_mode}
                    {pkg.travel_time ? ` (${pkg.travel_time})` : ""}
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <BedDouble className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest-700" />
                  <span>{pkg.accommodation_type}</span>
                </div>
              </div>

              {/* Clean hairline cost breakdown */}
              {pkg.cost_breakdown && pkg.cost_breakdown.length > 0 && (
                <div className="mt-3.5 border-t border-cream-200 pt-3.5">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-400">
                    Phân bổ dự kiến
                  </p>
                  <ul className="mt-2 space-y-1.5 text-xs">
                    {pkg.cost_breakdown.slice(0, 4).map((item, idx) => (
                      <li
                        key={`${item.category}-${idx}`}
                        className="flex items-baseline justify-between gap-2 text-ink-600"
                      >
                        <span className="truncate">{item.category}</span>
                        <span className="shrink-0 whitespace-nowrap font-semibold tabular-nums text-ink-900">
                          {formatVND(item.amount_vnd)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Pros & Cons */}
              <div className="mt-3.5 flex-1 space-y-3 border-t border-cream-200 pt-3.5 text-xs">
                {pkg.pros.length > 0 && (
                  <div>
                    <p className="font-semibold text-forest-900">Điểm cộng</p>
                    <ul className="mt-1.5 space-y-1 text-ink-600">
                      {pkg.pros.slice(0, 3).map((pro, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest-700" />
                          <span>{pro}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {pkg.cons.length > 0 && (
                  <div>
                    <p className="font-semibold text-terracotta-700">Cần lưu ý</p>
                    <ul className="mt-1.5 space-y-1 text-ink-600">
                      {pkg.cons.slice(0, 2).map((con, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-terracotta-600" />
                          <span>{con}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Clean rounded-full CTA */}
              <button
                type="button"
                disabled={disabled}
                aria-label={`Chọn ${pkg.tier_label}`}
                onClick={() => onSelectPackage(pkg.tier)}
                className={`mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${meta.buttonClass}`}
              >
                <span>{isSelected ? "Đang xem gói này" : "Chọn gói này"}</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
};
