import React, { useState } from "react";
import { Compass } from "lucide-react";

const failedUrls = new Set<string>();

interface SafeDestinationImageProps {
  src: string;
  fallbackSrc?: string;
  alt: string;
  region?: string;
  className?: string;
  priority?: boolean;
}

const REGION_GRADIENT: Record<string, string> = {
  "Miền Bắc": "from-forest-900 via-forest-800 to-forest-700",
  "Tây Bắc": "from-forest-950 via-forest-900 to-forest-700",
  "Đông Bắc": "from-forest-950 via-forest-800 to-forest-700",
  "Miền Trung": "from-forest-900 via-teal-800 to-terracotta-700",
  "Nam Trung Bộ": "from-teal-900 via-forest-800 to-terracotta-600",
  "Bắc Trung Bộ": "from-forest-900 via-forest-700 to-amber-700",
  "Tây Nguyên": "from-forest-950 via-forest-800 to-terracotta-700",
  "Đông Nam Bộ": "from-forest-900 via-emerald-800 to-terracotta-600",
  "Đồng bằng sông Cửu Long": "from-emerald-900 via-forest-800 to-amber-700",
};

/**
 * Ảnh điểm đến 3 tầng chống lỗi 404:
 * Tầng 1: URL ảnh thật -> Tầng 2: Ảnh dự phòng cục bộ (/images/fallbacks/...) -> Tầng 3: Gradient vùng miền tinh tế.
 */
export const SafeDestinationImage: React.FC<SafeDestinationImageProps> = ({
  src,
  fallbackSrc,
  alt,
  region,
  className = "",
  priority = false,
}) => {
  const initialStage: 0 | 1 | 2 = failedUrls.has(src)
    ? fallbackSrc && !failedUrls.has(fallbackSrc)
      ? 1
      : 2
    : 0;

  const [stage, setStage] = useState<0 | 1 | 2>(initialStage);
  const [loaded, setLoaded] = useState(false);

  const activeSrc = stage === 0 ? src : stage === 1 ? fallbackSrc ?? "" : "";

  const handleError = () => {
    if (activeSrc) failedUrls.add(activeSrc);
    if (stage === 0 && fallbackSrc && !failedUrls.has(fallbackSrc)) {
      setStage(1);
    } else {
      setStage(2);
    }
  };

  if (stage === 2 || !activeSrc) {
    const grad = (region && REGION_GRADIENT[region]) || "from-forest-900 via-forest-800 to-terracotta-700";
    return (
      <div
        role="img"
        aria-label={alt}
        className={`relative flex flex-col items-center justify-center bg-gradient-to-br ${grad} text-cream-50 select-none ${className}`}
      >
        <Compass className="w-8 h-8 opacity-75 mb-2" />
        <span className="font-display text-base font-semibold tracking-wide px-4 text-center">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-cream-100 ${className}`}>
      {!loaded && (
        <div className="absolute inset-0 animate-pulse bg-cream-200/80" aria-hidden="true" />
      )}
      <img
        src={activeSrc}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={handleError}
        className={`w-full h-full object-cover transition-all duration-500 group-hover:scale-[1.03] ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
};
