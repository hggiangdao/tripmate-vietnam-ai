import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Compass, Heart, RotateCcw } from "lucide-react";
import type { DestinationDTO } from "../../types/api";
import { useLanguage } from "../../context/LanguageContext";
import { formatVNDShort } from "../../utils/format";
import { DestinationGalleryCarousel } from "../common/DestinationGalleryCarousel";

interface DestinationCardProps {
  destination: DestinationDTO;
  priority?: boolean;
  onSelect: (dest: DestinationDTO) => void;
  onToggleFavorite: (dest: DestinationDTO, e: React.MouseEvent) => void;
  onPlanWithAI: (dest: DestinationDTO, e: React.MouseEvent) => void;
}

const HOVER_FLIP_DELAY_MS = 5000;

export const DestinationCard: React.FC<DestinationCardProps> = ({
  destination,
  priority = false,
  onSelect,
  onToggleFavorite,
  onPlanWithAI,
}) => {
  const { t } = useLanguage();
  const [flipped, setFlipped] = useState(false);
  const [hovering, setHovering] = useState(false);
  const hoverTimerRef = useRef<number | null>(null);

  const clearHoverTimer = () => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearHoverTimer();
  }, []);

  const restartHoverTimer = () => {
    clearHoverTimer();
    if (hovering && !flipped) {
      hoverTimerRef.current = window.setTimeout(() => {
        setFlipped(true);
        hoverTimerRef.current = null;
      }, HOVER_FLIP_DELAY_MS);
    }
  };

  const handleMouseEnter = () => {
    setHovering(true);
    clearHoverTimer();
    if (!flipped) {
      hoverTimerRef.current = window.setTimeout(() => {
        setFlipped(true);
        hoverTimerRef.current = null;
      }, HOVER_FLIP_DELAY_MS);
    }
  };

  const handleMouseLeave = () => {
    setHovering(false);
    clearHoverTimer();
    setFlipped(false);
  };

  const handleClickToggle = () => {
    clearHoverTimer();
    setFlipped((prev) => !prev);
  };

  return (
    /* Stationary outer wrapper handles 5s hover dwell cleanly without 3D edge jitter */
    <div
      style={{ perspective: "1100px" }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="group aspect-[5/6] w-full"
    >
      <article
        onClick={handleClickToggle}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleClickToggle();
          }
        }}
        role="button"
        tabIndex={0}
        aria-pressed={flipped}
        aria-label={
          flipped
            ? `Lật lại ảnh ${destination.name}`
            : `Ấn hoặc giữ chuột 5 giây để lật xem thông tin ${destination.name}`
        }
        style={{
          transformStyle: "preserve-3d",
          transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
          transition: "transform 680ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
        className="relative h-full w-full cursor-pointer rounded-[20px] focus-visible:outline-forest-900"
      >
        {/* ================= MẶT TRƯỚC: POSTER ẢNH TRÀN VIỀN GỌN ================= */}
        <div
          style={{
            backfaceVisibility: "hidden",
            WebkitBackfaceVisibility: "hidden",
            border: "1px solid rgba(255, 255, 255, 0.14)",
          }}
          className={`absolute inset-0 overflow-hidden rounded-[20px] bg-forest-950 shadow-editorial-lg ${
            flipped ? "pointer-events-none" : "pointer-events-auto"
          }`}
        >
          <div className="absolute inset-0">
            <DestinationGalleryCarousel
              images={
                destination.images && destination.images.length > 0
                  ? destination.images
                  : [destination.imageUrl]
              }
              fallbackSrc={destination.fallbackImageUrl}
              alt={destination.name}
              region={destination.region}
              priority={priority}
              size="compact"
              indicatorPosition="top-center"
              onInteract={restartHoverTimer}
              className="h-full w-full"
              imageClassName="h-full w-full [&_img]:brightness-[0.94] [&_img]:saturate-[0.92] [&_img]:duration-700 group-hover:[&_img]:brightness-100 group-hover:[&_img]:saturate-[1.04]"
            />
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(12, 29, 22, 0.24) 0%, rgba(12, 29, 22, 0.02) 40%, rgba(12, 29, 22, 0.45) 72%, rgba(10, 24, 18, 0.90) 100%)",
            }}
          />

          {/* Top row: Dark Frosted Region Pill + Heart */}
          <div className="absolute inset-x-3.5 top-3.5 z-10 flex items-center justify-between gap-2">
            <span
              style={{
                backgroundColor: "rgba(12, 29, 22, 0.46)",
                backdropFilter: "blur(12px) saturate(130%)",
                WebkitBackdropFilter: "blur(12px) saturate(130%)",
                border: "1px solid rgba(255, 255, 255, 0.20)",
              }}
              className="rounded-full px-2.5 py-0.5 text-[10px] font-medium tracking-wide text-white"
            >
              {destination.region}
            </span>

            <button
              type="button"
              onClick={(e) => onToggleFavorite(destination, e)}
              aria-label={destination.isFavorite ? "Bỏ yêu thích" : "Thêm vào yêu thích"}
              style={
                destination.isFavorite
                  ? undefined
                  : {
                      backgroundColor: "rgba(12, 29, 22, 0.44)",
                      backdropFilter: "blur(12px)",
                      WebkitBackdropFilter: "blur(12px)",
                      border: "1px solid rgba(255, 255, 255, 0.22)",
                    }
              }
              className={`flex h-8 w-8 items-center justify-center rounded-full transition-all duration-300 active:scale-95 ${
                destination.isFavorite
                  ? "bg-terracotta-600 text-white shadow-md"
                  : "text-white hover:bg-white hover:text-forest-950"
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${destination.isFavorite ? "fill-current" : ""}`} />
            </button>
          </div>

          {/* Compact front caption */}
          <div className="absolute inset-x-0 bottom-0 z-10 p-4">
            <p className="text-[11px] font-medium tracking-wide text-[#E7E2D8]">
              {destination.province}
              <span className="mx-1.5 opacity-60">•</span>
              {destination.recommendedDays.join("–")} {t("ngày", "days")}
            </p>
            <div className="mt-0.5 flex items-end justify-between gap-2">
              <h3
                className="font-display text-xl font-bold leading-tight text-white"
                style={{ textShadow: "0 2px 12px rgba(10, 24, 18, 0.45)" }}
              >
                {destination.name}
              </h3>
              <span className="shrink-0 text-[10px] font-medium text-white/75 transition group-hover:text-white">
                {t("Ấn để lật", "Click to flip")}
              </span>
            </div>
          </div>

          {/* Subtle 5-second dwell progress hairline */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[2px] overflow-hidden"
            style={{ backgroundColor: "rgba(255, 255, 255, 0.12)" }}
          >
            <div
              style={{
                width: hovering && !flipped ? "100%" : "0%",
                transition:
                  hovering && !flipped ? `width ${HOVER_FLIP_DELAY_MS}ms linear` : "none",
              }}
              className="h-full bg-white/75"
            />
          </div>
        </div>

        {/* ================= MẶT SAU: BƯU THIẾP TRẮNG BE GỌN (#F7F3EC) ================= */}
        <div
          style={{
            backfaceVisibility: "hidden",
            WebkitBackfaceVisibility: "hidden",
            transform: "rotateY(180deg)",
            backgroundColor: "#F7F3EC",
          }}
          className={`absolute inset-0 flex flex-col overflow-hidden rounded-[20px] border border-cream-200 p-4 shadow-editorial-lg sm:p-5 ${
            flipped ? "pointer-events-auto" : "pointer-events-none"
          }`}
        >
          {/* Top row: Heart + Minimal Editorial Crest + Flip-back */}
          <div className="relative flex items-center justify-between">
            <button
              type="button"
              onClick={(e) => onToggleFavorite(destination, e)}
              aria-label={destination.isFavorite ? "Bỏ yêu thích" : "Thêm vào yêu thích"}
              className={`flex h-7 w-7 items-center justify-center rounded-full border transition active:scale-95 ${
                destination.isFavorite
                  ? "border-terracotta-600 bg-terracotta-600 text-white"
                  : "border-cream-300 bg-white text-ink-600 hover:border-forest-900 hover:text-forest-950"
              }`}
            >
              <Heart
                className={`h-3 w-3 ${destination.isFavorite ? "fill-current" : ""}`}
              />
            </button>

            <Compass className="h-4 w-4 text-forest-900" strokeWidth={1.6} />

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                clearHoverTimer();
                setFlipped(false);
              }}
              aria-label={`Lật lại mặt ảnh ${destination.name}`}
              title="Lật lại ảnh"
              className="flex h-7 w-7 items-center justify-center rounded-full text-ink-400 transition hover:bg-cream-200 hover:text-forest-950"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Serif Title & Location */}
          <div className="mt-3">
            <h3 className="font-display text-xl font-semibold leading-tight tracking-tight text-ink-900">
              {destination.name}
            </h3>
            <p className="mt-0.5 text-[11px] font-medium text-ink-600">
              {destination.region} · {destination.province}
            </p>
          </div>

          {/* Airy Compact Description */}
          <p className="mt-2.5 line-clamp-3 text-xs leading-relaxed text-ink-900">
            {destination.description}
          </p>

          {/* Compact Highlights & Foods */}
          <div className="mt-3 space-y-1.5 border-t border-cream-200 pt-2.5 text-[11px] leading-relaxed text-ink-600">
            {destination.highlights.length > 0 && (
              <p className="line-clamp-1">
                <span className="font-semibold text-forest-950">{t("Nổi bật: ", "Highlights: ")}</span>
                {destination.highlights.slice(0, 3).join(", ")}
              </p>
            )}
            {destination.signatureFoods.length > 0 && (
              <p className="line-clamp-1">
                <span className="font-semibold text-forest-950">{t("Đặc sản: ", "Local food: ")}</span>
                {destination.signatureFoods.slice(0, 3).join(", ")}
              </p>
            )}
          </div>

          {/* Bottom Postcard Anchor */}
          <div className="mt-auto border-t border-cream-200 pt-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold tabular-nums text-forest-950">
                {t("Từ", "From")} {formatVNDShort(destination.dailyCostVnd.balanced)}
                <span className="font-normal text-ink-600">{t("/ngày", "/day")}</span>
              </p>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(destination);
                  }}
                  className="rounded-full px-2 py-1 text-[11px] font-semibold text-ink-600 transition hover:bg-cream-200 hover:text-forest-950"
                >
                  {t("Chi tiết", "Details")}
                </button>
                <button
                  type="button"
                  onClick={(e) => onPlanWithAI(destination, e)}
                  className="inline-flex items-center gap-1 rounded-full bg-forest-900 px-3 py-1.5 text-[11px] font-semibold text-cream-50 transition hover:bg-forest-800 active:scale-[0.98]"
                >
                  <span>{t("Lên lịch", "Plan")}</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
};
