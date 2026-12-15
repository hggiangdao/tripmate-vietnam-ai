import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import { destinationsApi, favoritesApi } from "../api/endpoints";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import {
  localizeDestination,
  localizeMacroRegion,
  localizeTag,
} from "../i18n/destinationsEn";
import type { DestinationDTO, MacroRegion } from "../types/api";
import { DestinationCard } from "../components/explore/DestinationCard";
import { DestinationDetailModal } from "../components/explore/DestinationDetailModal";

const MACRO_REGIONS: Array<MacroRegion | ""> = [
  "",
  "Miền Bắc",
  "Miền Trung",
  "Tây Nguyên",
  "Miền Nam",
];
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

export const ExplorePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, openAuthModal } = useAuth();
  const { lang, t } = useLanguage();

  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [macroRegion, setMacroRegion] = useState<MacroRegion | "">(
    (searchParams.get("macroRegion") as MacroRegion) || ""
  );
  const [tag, setTag] = useState(searchParams.get("tag") ?? "");
  const [month, setMonth] = useState<string>(searchParams.get("month") ?? "");

  // Progressive Disclosure: secondary filters stay tucked away until clicked or set via URL
  const [filtersExpanded, setFiltersExpanded] = useState<boolean>(
    Boolean(searchParams.get("tag") || searchParams.get("month"))
  );

  const [items, setItems] = useState<DestinationDTO[]>([]);
  const [availableTags, setAvailableTags] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeDest, setActiveDest] = useState<DestinationDTO | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    destinationsApi
      .list({
        search: search.trim() || undefined,
        macroRegion: macroRegion || undefined,
        tag: tag || undefined,
        month: month ? Number(month) : undefined,
        limit: 65,
      })
      .then((res) => {
        if (cancelled) return;
        setItems(res.items);
        setTotal(res.total);
        setAvailableTags(res.availableTags);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [search, macroRegion, tag, month, user]);

  const syncParams = (next: {
    search?: string;
    macroRegion?: string;
    tag?: string;
    month?: string;
  }) => {
    const p = new URLSearchParams();
    if (next.search) p.set("search", next.search);
    if (next.macroRegion) p.set("macroRegion", next.macroRegion);
    if (next.tag) p.set("tag", next.tag);
    if (next.month) p.set("month", next.month);
    setSearchParams(p, { replace: true });
  };

  const resetFilters = () => {
    setSearch("");
    setMacroRegion("");
    setTag("");
    setMonth("");
    setSearchParams({}, { replace: true });
  };

  const handleToggleFavorite = async (dest: DestinationDTO, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) {
      openAuthModal(
        "login",
        t(
          "Đăng nhập để lưu điểm đến yêu thích vào hồ sơ của bạn.",
          "Sign in to save favorite destinations to your profile."
        )
      );
      return;
    }
    try {
      if (dest.isFavorite) {
        await favoritesApi.remove(dest.id);
      } else {
        await favoritesApi.add(dest.id);
      }
      setItems((prev) =>
        prev.map((d) => (d.id === dest.id ? { ...d, isFavorite: !d.isFavorite } : d))
      );
      if (activeDest?.id === dest.id) {
        setActiveDest({ ...activeDest, isFavorite: !dest.isFavorite });
      }
    } catch {
      // ignore transient error
    }
  };

  const handlePlanWithAI = (dest: DestinationDTO, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const origin = user?.travelProfile.defaultOrigin || (lang === "en" ? "Ho Chi Minh City" : "TP.HCM");
    const days = dest.recommendedDays[0] ?? 3;
    const estBudgetM = Math.max(
      3,
      Math.round((dest.dailyCostVnd.balanced * days * 2 + 2_000_000) / 1_000_000)
    );
    const prompt =
      lang === "en"
        ? `I want to travel to ${dest.name} from ${origin} for ${days} days, budget around ${estBudgetM} million VND for 2 people.`
        : `Mình muốn đi ${dest.name} từ ${origin} trong ${days} ngày, ngân sách khoảng ${estBudgetM} triệu cho 2 người.`;
    navigate("/planner", { state: { initialPrompt: prompt, destinationName: dest.name } });
  };

  const secondaryFilterCount = (tag ? 1 : 0) + (month ? 1 : 0);
  const hasAnyFilter = Boolean(search || macroRegion || tag || month);

  return (
    <div className="relative min-h-screen overflow-x-clip bg-forest-950">
      {/* FULL-PAGE DREAMY MISTY ATMOSPHERIC BACKDROP (Fixed behind scrolling content) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <img
          src="/images/fallbacks/mountain-north.jpg"
          alt=""
          className="h-full w-full scale-110 object-cover object-center"
          style={{ filter: "blur(28px) saturate(0.82) brightness(0.76)" }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(16, 40, 34, 0.56) 0%, rgba(14, 34, 28, 0.68) 45%, rgba(11, 27, 22, 0.80) 100%)",
          }}
        />
      </div>

      {/* FOREGROUND CONTENT */}
      <div className="relative z-10">
        {/* 1. Compact Centered Editorial Masthead directly over misty backdrop */}
        <header className="mx-auto max-w-[1280px] px-5 pb-6 pt-9 text-center sm:px-8 sm:pt-11">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#E7E2D8]">
            {t("65 điểm đến ba miền", "65 Destinations Across Vietnam")}
          </p>
          <h1
            className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl"
            style={{ textShadow: "0 4px 24px rgba(10, 24, 18, 0.40)" }}
          >
            {t("Khám phá Việt Nam", "Explore Vietnam")}
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-[#EFECE6] sm:text-sm">
            {t(
              "Ấn vào thẻ hoặc giữ chuột 5 giây để lật xem câu chuyện, mùa đẹp và lên lịch trình riêng.",
              "Click a card or hover for 5 seconds to flip and explore highlights, best seasons, and plan your trip."
            )}
          </p>
        </header>

        {/* 2. Translucent Frosted-Glass Capsule Filter Dock */}
        <div className="mx-auto max-w-[1160px] px-5 sm:px-8">
          <div
            style={{
              backgroundColor: "rgba(12, 29, 22, 0.44)",
              backdropFilter: "blur(20px) saturate(140%)",
              WebkitBackdropFilter: "blur(20px) saturate(140%)",
              border: "1px solid rgba(255, 255, 255, 0.18)",
              boxShadow: "0 20px 50px -22px rgba(0, 0, 0, 0.45)",
            }}
            className="rounded-3xl p-3 sm:px-5 sm:py-3.5"
          >
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              {/* Frosted Search Pill */}
              <div className="relative w-full lg:max-w-xs">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/65" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    syncParams({ search: e.target.value, macroRegion, tag, month });
                  }}
                  placeholder={t("Tìm tên điểm đến, tỉnh thành...", "Search destinations, provinces...")}
                  style={{
                    backgroundColor: "rgba(255, 255, 255, 0.12)",
                    border: "1px solid rgba(255, 255, 255, 0.22)",
                  }}
                  className="w-full rounded-full py-2.5 pl-10 pr-8 text-sm text-white placeholder:text-white/60 transition focus:bg-white/20 focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      syncParams({ search: "", macroRegion, tag, month });
                    }}
                    aria-label="Xóa từ khóa"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-white/70 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Region Pills + Secondary Filter Disclosure */}
              <div className="flex flex-wrap items-center justify-between gap-2 lg:flex-1 lg:justify-end">
                <div className="flex flex-wrap items-center gap-1">
                  {MACRO_REGIONS.map((r) => (
                    <button
                      key={r || "all"}
                      type="button"
                      onClick={() => {
                        setMacroRegion(r);
                        syncParams({ search, macroRegion: r, tag, month });
                      }}
                      className={`rounded-full px-3.5 py-2 text-xs font-semibold transition-all ${
                        macroRegion === r
                          ? "bg-cream-50 text-forest-950 shadow-sm"
                          : "text-white/80 hover:bg-white/15 hover:text-white"
                      }`}
                    >
                      {r ? localizeMacroRegion(r, lang) : t("Tất cả", "All")}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFiltersExpanded((v) => !v)}
                    aria-expanded={filtersExpanded}
                    style={
                      filtersExpanded || secondaryFilterCount > 0
                        ? undefined
                        : {
                            backgroundColor: "rgba(255, 255, 255, 0.10)",
                            border: "1px solid rgba(255, 255, 255, 0.24)",
                          }
                    }
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      filtersExpanded || secondaryFilterCount > 0
                        ? "bg-cream-50 text-forest-950"
                        : "text-white hover:bg-white/20"
                    }`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <span>{t("Bộ lọc", "Filters")}</span>
                    {secondaryFilterCount > 0 && (
                      <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-forest-900 px-1 text-[10px] text-cream-50">
                        {secondaryFilterCount}
                      </span>
                    )}
                  </button>

                  {hasAnyFilter && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      title="Xóa tất cả bộ lọc"
                      aria-label="Xóa bộ lọc"
                      style={{
                        backgroundColor: "rgba(255, 255, 255, 0.10)",
                        border: "1px solid rgba(255, 255, 255, 0.24)",
                      }}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full text-white/85 transition hover:bg-white/20 hover:text-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Progressive Disclosure Row: Month & Style */}
            {filtersExpanded && (
              <div
                style={{ borderTop: "1px solid rgba(255, 255, 255, 0.14)" }}
                className="mt-3.5 flex flex-col gap-3 pt-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <label
                    htmlFor="explore-month"
                    className="text-xs font-semibold text-[#E7E2D8]"
                  >
                    {t("Mùa đẹp:", "Best season:")}
                  </label>
                  <select
                    id="explore-month"
                    aria-label={t("Lọc theo tháng đẹp", "Filter by best month")}
                    value={month}
                    onChange={(e) => {
                      setMonth(e.target.value);
                      syncParams({ search, macroRegion, tag, month: e.target.value });
                    }}
                    className="rounded-full border border-white/25 bg-forest-950 px-3.5 py-1.5 text-xs font-semibold text-white focus:border-white focus:outline-none"
                  >
                    <option value="">{t("Mọi tháng trong năm", "Any month")}</option>
                    {MONTHS.map((m) => (
                      <option key={m} value={String(m)}>
                        {t(`Đẹp vào Tháng ${m}`, `Best in Month ${m}`)}
                      </option>
                    ))}
                  </select>
                </div>

                {availableTags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-xs font-semibold text-[#E7E2D8]">
                      {t("Phong cách:", "Style:")}
                    </span>
                    {availableTags.slice(0, 10).map((tagItem) => (
                      <button
                        key={tagItem}
                        type="button"
                        onClick={() => {
                          const nextTag = tag === tagItem ? "" : tagItem;
                          setTag(nextTag);
                          syncParams({ search, macroRegion, tag: nextTag, month });
                        }}
                        style={
                          tag === tagItem
                            ? undefined
                            : {
                                backgroundColor: "rgba(255, 255, 255, 0.10)",
                                border: "1px solid rgba(255, 255, 255, 0.18)",
                              }
                        }
                        className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                          tag === tagItem
                            ? "bg-terracotta-600 text-white"
                            : "text-white/85 hover:bg-white/20 hover:text-white"
                        }`}
                      >
                        {localizeTag(tagItem, lang)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 3. Full-Bleed Editorial Poster Gallery */}
        <main className="mx-auto max-w-[1280px] px-5 pb-20 pt-9 sm:px-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2 text-sm text-[#E7E2D8]">
            <span>
              {t("Tìm thấy", "Found")}{" "}
              <strong className="tabular-nums text-white">{total}</strong>{" "}
              {t("địa điểm phù hợp", "matching destinations")}
            </span>
            {(tag || month) && (
              <div className="flex items-center gap-2 text-xs">
                {month && (
                  <span
                    style={{
                      backgroundColor: "rgba(255, 255, 255, 0.14)",
                      border: "1px solid rgba(255, 255, 255, 0.22)",
                    }}
                    className="rounded-full px-3 py-1 font-semibold text-white"
                  >
                    {t(`Tháng ${month}`, `Month ${month}`)}
                  </span>
                )}
                {tag && (
                  <span className="rounded-full bg-terracotta-600 px-3 py-1 font-semibold text-white">
                    {localizeTag(tag, lang)}
                  </span>
                )}
              </div>
            )}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 12 }).map((_, idx) => (
                <div
                  key={idx}
                  style={{ backgroundColor: "rgba(255, 255, 255, 0.10)" }}
                  className="aspect-[5/6] animate-pulse rounded-[20px]"
                />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div
              style={{
                backgroundColor: "rgba(12, 29, 22, 0.48)",
                backdropFilter: "blur(16px)",
                WebkitBackdropFilter: "blur(16px)",
                border: "1px solid rgba(255, 255, 255, 0.18)",
              }}
              className="rounded-3xl p-14 text-center text-white"
            >
              <p className="mb-2 font-display text-2xl font-bold text-white">
                {t("Chưa tìm thấy điểm đến nào khớp bộ lọc", "No destinations match your filters")}
              </p>
              <p className="mb-6 text-sm text-[#E7E2D8]">
                {t(
                  "Hãy thử xóa bớt bộ lọc để xem lại toàn bộ 65 điểm đến khắp Việt Nam.",
                  "Try clearing some filters to explore all 65 destinations across Vietnam."
                )}
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[44px] rounded-full bg-cream-50 px-6 py-2.5 text-sm font-semibold text-forest-950 transition hover:bg-white"
              >
                {t("Xem lại toàn bộ 65 địa điểm", "View all 65 destinations")}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {items.map((dest, idx) => (
                <DestinationCard
                  key={dest.id}
                  destination={localizeDestination(dest, lang)}
                  priority={idx < 8}
                  onSelect={setActiveDest}
                  onToggleFavorite={handleToggleFavorite}
                  onPlanWithAI={handlePlanWithAI}
                />
              ))}
            </div>
          )}
        </main>
      </div>

      <DestinationDetailModal
        destination={activeDest ? localizeDestination(activeDest, lang) : null}
        onClose={() => setActiveDest(null)}
        onToggleFavorite={handleToggleFavorite}
        onPlanWithAI={(dest) => {
          setActiveDest(null);
          handlePlanWithAI(dest);
        }}
      />
    </div>
  );
};
