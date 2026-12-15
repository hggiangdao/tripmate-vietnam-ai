import React, { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { SafeDestinationImage } from "./SafeDestinationImage";

interface DestinationGalleryCarouselProps {
  images?: string[] | null;
  fallbackSrc: string;
  alt: string;
  region?: string;
  priority?: boolean;
  size?: "compact" | "hero";
  indicatorPosition?: "top-center" | "bottom-center" | "top-right";
  onInteract?: () => void;
  className?: string;
  imageClassName?: string;
}

export const DestinationGalleryCarousel: React.FC<DestinationGalleryCarouselProps> = ({
  images,
  fallbackSrc,
  alt,
  region,
  priority = false,
  size = "compact",
  indicatorPosition = "bottom-center",
  onInteract,
  className = "h-full w-full",
  imageClassName = "h-full w-full",
}) => {
  const slides = useMemo(() => {
    const cleaned = (images ?? []).filter((u): u is string => Boolean(u && u.trim()));
    const unique = [...new Set(cleaned)];
    return unique.length > 0 ? unique : [fallbackSrc];
  }, [images, fallbackSrc]);

  const [index, setIndex] = useState(0);

  const slidesSignature = slides.join("|");
  useEffect(() => {
    setIndex(0);
  }, [slidesSignature]);

  const safeIndex = index < slides.length ? index : 0;
  const currentSrc = slides[safeIndex] ?? fallbackSrc;
  const hasMultiple = slides.length > 1;

  const goPrev = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onInteract?.();
    setIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const goNext = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onInteract?.();
    setIndex((prev) => (prev + 1) % slides.length);
  };

  const goTo = (targetIdx: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onInteract?.();
    setIndex(targetIdx);
  };

  const btnSizeClass =
    size === "hero" ? "h-9 w-9 left-3.5 right-3.5" : "h-7 w-7 left-2.5 right-2.5";
  const iconSizeClass = size === "hero" ? "h-4 w-4" : "h-3.5 w-3.5";

  const glassBtnStyle: React.CSSProperties = {
    backgroundColor: "rgba(12, 29, 22, 0.56)",
    backdropFilter: "blur(10px)",
    WebkitBackdropFilter: "blur(10px)",
    border: "1px solid rgba(255, 255, 255, 0.28)",
  };

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <SafeDestinationImage
        key={currentSrc}
        src={currentSrc}
        fallbackSrc={fallbackSrc}
        alt={hasMultiple ? `${alt} — ảnh ${safeIndex + 1}/${slides.length}` : alt}
        region={region}
        priority={priority}
        className={imageClassName}
      />

      {hasMultiple && (
        <>
          <button
            type="button"
            onClick={goPrev}
            onMouseDown={(e) => e.stopPropagation()}
            aria-label={`Ảnh trước của ${alt}`}
            title="Ảnh trước"
            style={glassBtnStyle}
            className={`absolute top-1/2 z-20 flex -translate-y-1/2 items-center justify-center rounded-full text-white shadow-sm transition hover:bg-white hover:text-forest-950 active:scale-95 ${
              size === "hero" ? "left-3.5 h-9 w-9" : "left-2.5 h-7 w-7"
            }`}
          >
            <ChevronLeft className={iconSizeClass} />
          </button>

          <button
            type="button"
            onClick={goNext}
            onMouseDown={(e) => e.stopPropagation()}
            aria-label={`Ảnh tiếp theo của ${alt}`}
            title="Ảnh tiếp theo"
            style={glassBtnStyle}
            className={`absolute top-1/2 z-20 flex -translate-y-1/2 items-center justify-center rounded-full text-white shadow-sm transition hover:bg-white hover:text-forest-950 active:scale-95 ${
              size === "hero" ? "right-3.5 h-9 w-9" : "right-2.5 h-7 w-7"
            } ${btnSizeClass.includes("h-9") ? "" : ""}`}
          >
            <ChevronRight className={iconSizeClass} />
          </button>

          {indicatorPosition === "top-right" ? (
            <span
              style={glassBtnStyle}
              className="pointer-events-none absolute right-3.5 top-3.5 z-20 rounded-full px-2.5 py-0.5 text-[10px] font-semibold tabular-nums text-white"
            >
              {safeIndex + 1} / {slides.length}
            </span>
          ) : (
            <div
              className={`absolute left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full px-2 py-1 ${
                indicatorPosition === "top-center" ? "top-3.5" : "bottom-3"
              }`}
              style={{
                backgroundColor: "rgba(12, 29, 22, 0.44)",
                backdropFilter: "blur(8px)",
                WebkitBackdropFilter: "blur(8px)",
              }}
            >
              {slides.map((src, idx) => (
                <button
                  key={src}
                  type="button"
                  onClick={(e) => goTo(idx, e)}
                  onMouseDown={(e) => e.stopPropagation()}
                  aria-label={`Xem ảnh ${idx + 1} của ${alt}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === safeIndex ? "w-4 bg-white" : "w-1.5 bg-white/45 hover:bg-white/80"
                  }`}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
