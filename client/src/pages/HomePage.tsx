import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";

const HERO_SLIDES = [
  {
    id: "hero-1",
    labelVi: "Tràng An • Ninh Bình",
    labelEn: "Trang An • Ninh Binh",
    srcVi: "/images/fallbacks/hero/1.jpg",
    srcEn: "/images/fallbacks/hero-en/1.jpg",
    fallback: "/images/fallbacks/heritage-town.jpg",
  },
  {
    id: "hero-2",
    labelVi: "Ruộng bậc thang • Tây Bắc",
    labelEn: "Rice Terraces • Northwest Vietnam",
    srcVi: "/images/fallbacks/hero/2.jpg",
    srcEn: "/images/fallbacks/hero-en/2.jpg",
    fallback: "/images/fallbacks/mountain-north.jpg",
  },
  {
    id: "hero-3",
    labelVi: "Chiều quăng lưới • Miền Trung",
    labelEn: "Sunset Fishing • Central Vietnam",
    srcVi: "/images/fallbacks/hero/3.jpg",
    srcEn: "/images/fallbacks/hero-en/3.jpg",
    fallback: "/images/fallbacks/beach-island.jpg",
  },
  {
    id: "hero-4",
    labelVi: "Biển sớm bình yên • Việt Nam",
    labelEn: "Peaceful Morning Sea • Vietnam",
    srcVi: "/images/fallbacks/hero/4.jpg",
    srcEn: "/images/fallbacks/hero-en/4.jpg",
    fallback: "/images/fallbacks/beach-island.jpg",
  },
];

const HERO_INTERVAL_MS = 5000;

export const HomePage: React.FC = () => {
  const { user, openAuthModal } = useAuth();
  const { isEn, t } = useLanguage();

  const [activeSlide, setActiveSlide] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion || heroPaused) return;

    let timerId: number | null = null;

    const startTimer = () => {
      if (timerId !== null) window.clearInterval(timerId);
      timerId = window.setInterval(() => {
        setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length);
      }, HERO_INTERVAL_MS);
    };

    const stopTimer = () => {
      if (timerId !== null) {
        window.clearInterval(timerId);
        timerId = null;
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        stopTimer();
      } else {
        startTimer();
      }
    };

    if (!document.hidden) {
      startTimer();
    }
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      stopTimer();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [heroPaused]);

  const handlePrevSlide = () => {
    setActiveSlide((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  };

  const handleNextSlide = () => {
    setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  const currentSlide = HERO_SLIDES[activeSlide] ?? HERO_SLIDES[0]!;

  return (
    <section
      aria-label="Vietnam Travel — Lịch trình du lịch Việt Nam"
      onMouseEnter={() => setHeroPaused(true)}
      onMouseLeave={() => setHeroPaused(false)}
      className="relative flex min-h-screen w-full flex-col justify-center overflow-hidden bg-forest-950"
    >
      <h1 className="sr-only">
        Vietnam Travel — Lịch trình du lịch Việt Nam làm riêng cho ngân sách và gu của bạn.
      </h1>

      {/* Full-viewport 4-slide crossfade (on mobile preserves 16:9 framing so Vietnam TRAVEL is never cropped) */}
      <div className="relative aspect-[16/9] w-full overflow-hidden sm:aspect-auto sm:h-screen">
        {HERO_SLIDES.map((slide, idx) => {
          const slideSrc = isEn ? slide.srcEn : slide.srcVi;
          const slideLabel = isEn ? slide.labelEn : slide.labelVi;
          return (
          <img
            key={`${slide.id}-${isEn ? "en" : "vi"}`}
            src={slideSrc}
            alt={slideLabel}
            loading={idx === 0 ? "eager" : "lazy"}
            decoding="async"
            onError={(e) => {
              const target = e.currentTarget;
              if (!target.dataset.fb) {
                target.dataset.fb = "1";
                target.src = slide.srcVi;
              } else if (target.dataset.fb === "1") {
                target.dataset.fb = "2";
                target.src = slide.fallback;
              }
            }}
            className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-1000 ease-in-out ${
              idx === activeSlide ? "opacity-100" : "opacity-0"
            }`}
          />
          );
        })}

        {/* Gentle bottom vignette only so buttons and dots stay crisp */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(12, 29, 22, 0) 62%, rgba(12, 29, 22, 0.52) 100%)",
          }}
        />

        {/* 2 clean buttons placed cleanly below the fixed text (Desktop & Tablet) */}
        <div className="absolute inset-x-0 bottom-[13%] z-10 hidden items-center justify-center gap-4 px-5 sm:flex md:bottom-[15%]">
          <Link
            to="/planner"
            className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-cream-50 px-8 py-3 text-sm font-semibold text-forest-950 shadow-xl transition hover:-translate-y-0.5 hover:bg-white active:scale-[0.98] md:text-[15px]"
          >
            {t("Lên kế hoạch ngay", "Plan Your Trip")}
          </Link>

          {user ? (
            <Link
              to="/trips"
              style={{ backgroundColor: "rgba(17, 43, 32, 0.58)" }}
              className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-white/90 px-8 py-3 text-sm font-semibold text-white backdrop-blur-sm transition hover:-translate-y-0.5 hover:bg-white hover:text-forest-950 active:scale-[0.98] md:text-[15px]"
            >
              {t("Chuyến đi của tôi", "My Trips")}
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal("login")}
              style={{ backgroundColor: "rgba(17, 43, 32, 0.58)" }}
              className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-white/90 px-8 py-3 text-sm font-semibold text-white backdrop-blur-sm transition hover:-translate-y-0.5 hover:bg-white hover:text-forest-950 active:scale-[0.98] md:text-[15px]"
            >
              {t("Đăng nhập", "Sign In")}
            </button>
          )}
        </div>

        {/* Minimal 4-slide switcher along bottom edge */}
        <div className="absolute bottom-3 left-0 right-0 z-10 mx-auto flex max-w-[1280px] items-center justify-between px-4 sm:bottom-6 sm:px-8">
          <span
            className="text-[11px] font-medium tracking-wide text-white/90 sm:text-xs"
            style={{ textShadow: "0 1px 8px rgba(0, 0, 0, 0.6)" }}
          >
            {isEn ? currentSlide.labelEn : currentSlide.labelVi}
          </span>

          <div className="flex items-center gap-2.5">
            <div
              className="flex items-center gap-1.5"
              role="tablist"
              aria-label={t("Chọn ảnh nền Việt Nam", "Select background")}
            >
              {HERO_SLIDES.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeSlide}
                  aria-label={`${t("Xem ảnh", "View slide")} ${idx + 1}: ${
                    isEn ? slide.labelEn : slide.labelVi
                  }`}
                  onClick={() => setActiveSlide(idx)}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    idx === activeSlide
                      ? "w-7 bg-white"
                      : "w-2.5 bg-white/45 hover:bg-white/80"
                  }`}
                />
              ))}
            </div>

            <div className="hidden items-center gap-1.5 sm:flex">
              <button
                type="button"
                onClick={handlePrevSlide}
                aria-label="Ảnh trước"
                style={{ backgroundColor: "rgba(17, 43, 32, 0.55)" }}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/40 text-white transition hover:border-white hover:bg-forest-950"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleNextSlide}
                aria-label="Ảnh tiếp theo"
                style={{ backgroundColor: "rgba(17, 43, 32, 0.55)" }}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/40 text-white transition hover:border-white hover:bg-forest-950"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 2 buttons on mobile right below the 16:9 image */}
      <div className="flex items-center justify-center gap-3 px-5 py-6 sm:hidden">
        <Link
          to="/planner"
          className="inline-flex min-h-[46px] flex-1 items-center justify-center rounded-full bg-cream-50 px-4 py-2.5 text-sm font-semibold text-forest-950"
        >
          {t("Lên kế hoạch ngay", "Plan Your Trip")}
        </Link>
        {user ? (
          <Link
            to="/trips"
            className="inline-flex min-h-[46px] flex-1 items-center justify-center rounded-full border border-white/85 px-4 py-2.5 text-sm font-semibold text-white"
          >
            {t("Chuyến đi của tôi", "My Trips")}
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => openAuthModal("login")}
            className="inline-flex min-h-[46px] flex-1 items-center justify-center rounded-full border border-white/85 px-4 py-2.5 text-sm font-semibold text-white"
          >
            {t("Đăng nhập", "Sign In")}
          </button>
        )}
      </div>
    </section>
  );
};
